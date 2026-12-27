import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import data from '../src/data/reference-data.json' with { type: 'json' };
import adventureWorlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import { newCampaign, command, allRegionDefinitions, dailyMoves } from '../src/core/campaign.js';
import { adventureGeometryForWorld, adventureMap, routeTo } from '../src/core/navigation.js';
import { SAVE_KEY, VIEW_KEY, encode } from '../src/core/save.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT_DIR = path.resolve(ROOT, 'qa', 'adventure-pass2-20261208');
const CACHE_IDS = new Set(['food', 'wood', 'stone', 'gold']);

async function loadPlaywrightChromium() {
  try {
    const pw = await import('playwright');
    if (pw?.chromium) return pw.chromium;
  } catch { /* fall through to cached runtime */ }
  const cachedPath = path.join(os.homedir(), '.cache', 'codex-runtimes', 'codex-primary-runtime', 'dependencies', 'node', 'node_modules', 'playwright', 'index.mjs');
  if (fs.existsSync(cachedPath)) {
    const pw = await import(pathToFileURL(cachedPath).href);
    if (pw?.chromium) return pw.chromium;
  }
  throw new Error('Playwright chromium module could not be resolved');
}

function findChromeExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  return candidates.find(candidate => fs.existsSync(candidate));
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(err => (err ? reject(err) : resolve(port)));
    });
  });
}

function buildAdventureState({ age = 0, worldId = 'grasslands', classType = 'knight', seed = 5501, moves = null, reducedMotion = false, approachSiteId = null, pendingGuard = false, atCache = false }) {
  const now = Date.now();
  let state = newCampaign(contract, data, now, seed, worldId);
  state = command(state, { id: 'init-class', type: 'SET_CLASS', payload: { class: classType } }, state.clock, data);
  state.age = age;
  state.hero.skills.logistics = 3;
  state.hero.equip.boots = { kind: 'gear', slot: 'boots', age: 7, quality: 3, id: 'boots-7' };
  state = command(state, { id: 'init-enter', type: 'ENTER_ADVENTURE', payload: {} }, state.clock, data);
  state.clock = Date.now();

  if (reducedMotion) {
    state.settings.reducedMotion = true;
  }

  const world = adventureWorlds.find(w => w.id === worldId);
  const geo = adventureGeometryForWorld(contract.geometry.adventure, world, state.seed);
  const map = adventureMap(geo);
  const start = [state.adventure.x, state.adventure.y];

  if (approachSiteId) {
    const site = geo.sites.find(s => s.id === approachSiteId);
    if (site) {
      const route = routeTo(map, start, site.approach);
      if (route?.cells?.length) {
        state = command(state, { id: 'site-approach', type: 'MOVE', payload: { path: route.cells } }, state.clock, data);
      } else {
        state.adventure.x = site.approach[0];
        state.adventure.y = site.approach[1];
      }
    }
  } else if (atCache) {
    const cacheRoutes = Object.entries(geo.anchors)
      .filter(([id]) => CACHE_IDS.has(id))
      .map(([id, pos]) => {
        const target = pos.map(Math.floor);
        let route = null;
        try { route = routeTo(map, start, target); } catch { route = null; }
        return { id, target, route, cost: route?.cost ?? 999, path: route?.cells ?? [] };
      })
      .sort((a, b) => a.cost - b.cost);
    if (cacheRoutes.length > 0 && cacheRoutes[0].path.length > 0) {
      state = command(state, { id: 'cache-approach', type: 'MOVE', payload: { path: cacheRoutes[0].path } }, state.clock, data);
    } else if (cacheRoutes.length > 0) {
      state.adventure.x = cacheRoutes[0].target[0];
      state.adventure.y = cacheRoutes[0].target[1];
    }
  } else if (pendingGuard) {
    const guardRoutes = Object.entries(geo.anchors)
      .filter(([id]) => id.startsWith('guard-'))
      .map(([id, pos]) => {
        const target = pos.map(Math.floor);
        let route = null;
        try { route = routeTo(map, start, target); } catch { route = null; }
        return { id, target, route, cost: route?.cost ?? 999, path: route?.cells ?? [] };
      })
      .sort((a, b) => a.cost - b.cost);

    if (guardRoutes.length > 0 && guardRoutes[0].path.length > 0) {
      state = command(state, { id: 'guard-approach', type: 'MOVE', payload: { path: guardRoutes[0].path } }, state.clock, data);
    }
  }

  if (moves !== null) {
    state.adventure.moves = Math.min(moves, dailyMoves(state, data));
  }

  return state;
}

async function enterAdventure(page) {
  await page.waitForFunction(() => Boolean(window.rebornSnapshot?.()), { timeout: 15000 });
  const onHome = await page.evaluate(() => {
    const app = document.querySelector('#app');
    const cont = document.querySelector('[data-choice="continue"]');
    return app?.dataset?.view === 'home' && Boolean(cont);
  });
  if (onHome) {
    const cont = page.locator('[data-choice="continue"]').first();
    if (await cont.isVisible().catch(() => false)) {
      await cont.click();
    }
  }
  await page.waitForSelector('#app[data-view="adventure"]', { timeout: 15000 });
  await page.waitForSelector('#world', { timeout: 15000 });
}

async function measureAdventureLayout(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const selectors = [
      'header',
      'header > *',
      '#nav',
      '#scene-ui',
      '#adventure-minimap',
      '.adventure-hero-panel',
      '.adventure-quick-access',
      '.adventure-camera-controls',
      '#dock',
      'button.adventure-edge-pill',
      '.adventure-route-pill',
      '.adventure-edge-card',
    ];
    const isVisible = el => {
      if (!el) return false;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0.5 && r.height > 0.5;
    };
    const clampRect = r => {
      const left = Math.max(0, Math.min(vw, r.left));
      const top = Math.max(0, Math.min(vh, r.top));
      const right = Math.max(left, Math.min(vw, r.right));
      const bottom = Math.max(top, Math.min(vh, r.bottom));
      return { left, top, right, bottom, width: right - left, height: bottom - top };
    };
    const hudNodes = [];
    for (const selector of selectors) {
      for (const el of document.querySelectorAll(selector)) {
        if (!isVisible(el)) continue;
        const rect = clampRect(el.getBoundingClientRect());
        if (rect.width <= 0 || rect.height <= 0) continue;
        hudNodes.push({ selector, el, rect });
      }
    }
    const labelNodes = [];
    for (const el of document.querySelectorAll('#labels span')) {
      if (!isVisible(el)) continue;
      const rect = clampRect(el.getBoundingClientRect());
      if (rect.width <= 0 || rect.height <= 0) continue;
      labelNodes.push({ selector: `#labels span("${el.textContent?.trim() || ''}")`, el, rect });
    }

    // Exact coordinate-compression rectangle union area (NO fudge factor)
    const xs = [...new Set(hudNodes.flatMap(n => [n.rect.left, n.rect.right]))].sort((a, b) => a - b);
    const ys = [...new Set(hudNodes.flatMap(n => [n.rect.top, n.rect.bottom]))].sort((a, b) => a - b);
    let unionArea = 0;
    for (let i = 0; i < xs.length - 1; i += 1) {
      const dx = xs[i + 1] - xs[i];
      if (dx <= 0) continue;
      const mx = (xs[i] + xs[i + 1]) * 0.5;
      for (let j = 0; j < ys.length - 1; j += 1) {
        const dy = ys[j + 1] - ys[j];
        if (dy <= 0) continue;
        const my = (ys[j] + ys[j + 1]) * 0.5;
        if (hudNodes.some(n => mx >= n.rect.left && mx <= n.rect.right && my >= n.rect.top && my <= n.rect.bottom)) {
          unionArea += dx * dy;
        }
      }
    }
    const totalArea = Math.max(1, vw * vh);
    const usefulRatio = Math.max(0, 1 - unionArea / totalArea);

    const collisions = [];
    const checkPair = (a, b) => {
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) return;
      const ix = Math.max(0, Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left));
      const iy = Math.max(0, Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top));
      const area = ix * iy;
      if (ix >= 1 && iy >= 1 && area >= 1) {
        collisions.push({
          a: a.selector,
          b: b.selector,
          overlapWidth: Number(ix.toFixed(2)),
          overlapHeight: Number(iy.toFixed(2)),
          overlapArea: Number(area.toFixed(2)),
        });
      }
    };
    for (let i = 0; i < hudNodes.length; i += 1) {
      for (let j = i + 1; j < hudNodes.length; j += 1) checkPair(hudNodes[i], hudNodes[j]);
      for (const lbl of labelNodes) checkPair(hudNodes[i], lbl);
    }

    const hitTargetFailures = [];
    for (const sel of ['button.adventure-quick-action', '.adventure-camera-controls button', '#dock button', '#nav button', 'button.adventure-edge-pill', 'button.adventure-route-pill', '.adventure-edge-card button']) {
      for (const btn of document.querySelectorAll(sel)) {
        if (!isVisible(btn)) continue;
        const r = btn.getBoundingClientRect();
        if (r.width < 43.5 || r.height < 43.5) {
          hitTargetFailures.push({
            selector: sel,
            choice: btn.dataset.choice || btn.textContent?.trim() || '',
            width: Number(r.width.toFixed(1)),
            height: Number(r.height.toFixed(1)),
          });
        }
      }
    }

    const heroEl = document.querySelector('[data-live-hero="1"] [data-adventure-travel-mode]');
    const heroRectRaw = heroEl?.getBoundingClientRect?.() || null;
    const heroVisibleCheck = heroRectRaw
      ? {
          present: true,
          ok: heroRectRaw.width > 12 && heroRectRaw.height > 12 && heroRectRaw.left >= 0 && heroRectRaw.top >= 0 && heroRectRaw.right <= vw && heroRectRaw.bottom <= vh,
          rect: {
            left: Number(heroRectRaw.left.toFixed(1)),
            top: Number(heroRectRaw.top.toFixed(1)),
            right: Number(heroRectRaw.right.toFixed(1)),
            bottom: Number(heroRectRaw.bottom.toFixed(1)),
            width: Number(heroRectRaw.width.toFixed(1)),
            height: Number(heroRectRaw.height.toFixed(1)),
          },
        }
      : { present: false, ok: false, rect: null };

    const minimapLabelEl = document.querySelector('.minimap-label');
    const minimapLabel = minimapLabelEl?.textContent || '';
    const minimapClipped = minimapLabelEl ? (minimapLabelEl.scrollWidth > minimapLabelEl.clientWidth + 2) : false;

    return {
      viewport: { width: vw, height: vh },
      unionArea: Math.round(unionArea),
      usefulRatio,
      collisions,
      hitTargetFailures,
      heroVisibleCheck,
      minimapLabel,
      minimapClipped,
    };
  });
}

async function main() {
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  const port = await getFreePort();
  console.log(`Starting server on port ${port}...`);
  const serverProc = spawn(process.execPath, ['scripts/serve.mjs', '--port', String(port)], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  await new Promise((resolve, reject) => {
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => reject(new Error(`Server startup timeout (${stderr})`)), 10000);
    serverProc.stdout.on('data', chunk => {
      stdout += String(chunk);
      if (stdout.includes(`http://127.0.0.1:${port}`)) {
        clearTimeout(timer);
        resolve();
      }
    });
    serverProc.stderr.on('data', chunk => { stderr += String(chunk); });
    serverProc.once('exit', code => {
      clearTimeout(timer);
      reject(new Error(`Server exited early (${code}): ${stderr}`));
    });
  });

  const chromePath = findChromeExecutable();
  console.log(`Using Chrome at: ${chromePath}`);
  const chromium = await loadPlaywrightChromium();
  const browser = await chromium.launch({
    headless: true,
    ...(chromePath ? { executablePath: chromePath } : {}),
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  const realms = [
    { num: '01', id: 'grasslands', name: 'Sunlit Riverlands' },
    { num: '02', id: 'tundra', name: 'Frostpeak Tundra' },
    { num: '03', id: 'haunted-marsh', name: 'Mourning Fen' },
    { num: '04', id: 'desert-volcano', name: 'Ash & Cinder Dunes' },
    { num: '05', id: 'underworld', name: 'Deep Chasm' },
    { num: '06', id: 'feywild', name: 'Sylvan Glade' },
    { num: '07', id: 'archipelago', name: 'Shattered Atolls' },
    { num: '08', id: 'mesa-savanna', name: 'Crimson Plateau' },
    { num: '09', id: 'astral-peaks', name: 'Skyreach Bastion' },
    { num: '10', id: 'blood-moon', name: 'Eclipse Rift' },
    { num: '11', id: 'jade-karst', name: 'Bamboo Pillars' },
    { num: '12', id: 'sunken-jungle', name: 'Drowned Canopy' },
  ];

  const keyRealms = ['grasslands', 'tundra', 'desert-volcano', 'underworld', 'sunken-jungle'];
  const metrics = {
    realmsCaptured: 0,
    mobileCaptured: 0,
    motionFramesCaptured: 0,
    interactionsCaptured: 0,
    consoleErrors: [],
    pageErrors: [],
    usefulWorldRatios: {},
    collisions: [],
    hitTargetFailures: [],
    heroVisibilityFailures: [],
    minimapClipped: [],
    cacheCollection: null,
    travelMotionCheck: null,
    returnPassageCheck: null,
  };

  try {
    // 1. Capture All 12 Realms at 1280x720 + honest layout/collision audit
    console.log('\n--- Capturing All 12 Realms at Desktop 1280x720 ---');
    for (const r of realms) {
      const state = buildAdventureState({ age: 0, worldId: r.id });
      const rawSave = encode(state, data);

      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      await context.addInitScript(({ key, viewKey, saveText }) => {
        window.localStorage.setItem(key, saveText);
        window.localStorage.setItem(viewKey, 'adventure');
      }, { key: SAVE_KEY, viewKey: VIEW_KEY, saveText: rawSave });

      const page = await context.newPage();
      page.on('console', msg => { if (msg.type() === 'error') metrics.consoleErrors.push(`[${r.id}] ${msg.text()}`); });
      page.on('pageerror', err => { metrics.pageErrors.push(`[${r.id}] ${err.message || String(err)}`); });

      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await enterAdventure(page);
      await page.waitForTimeout(400);

      const layout = await measureAdventureLayout(page);
      const key = `${r.id}-1280x720`;
      metrics.usefulWorldRatios[key] = Number(layout.usefulRatio.toFixed(4));
      for (const c of layout.collisions) metrics.collisions.push({ screen: key, ...c });
      for (const f of layout.hitTargetFailures) metrics.hitTargetFailures.push({ screen: key, ...f });
      if (!layout.heroVisibleCheck?.ok) metrics.heroVisibilityFailures.push({ screen: key, ...layout.heroVisibleCheck });
      if (layout.minimapClipped) metrics.minimapClipped.push({ screen: key, text: layout.minimapLabel });

      const filename = `${r.num}-${r.id}-1280x720.png`;
      await page.screenshot({ path: path.join(OUTPUT_DIR, filename) });
      console.log(`Saved ${filename} (useful: ${(layout.usefulRatio * 100).toFixed(1)}%, collisions: ${layout.collisions.length}, hitFails: ${layout.hitTargetFailures.length}, minimap: "${layout.minimapLabel}")`);
      metrics.realmsCaptured++;
      await context.close();
    }

    // 2. Capture Key Realms at Mobile Landscape: 933x424 and 825x375
    console.log('\n--- Capturing Key Realms at Mobile Landscape (933x424 and 825x375) ---');
    const mobileSizes = [
      { width: 933, height: 424, suffix: '933x424' },
      { width: 825, height: 375, suffix: '825x375' },
    ];

    for (const rId of keyRealms) {
      const state = buildAdventureState({ age: 0, worldId: rId });
      const rawSave = encode(state, data);

      for (const size of mobileSizes) {
        const context = await browser.newContext({ viewport: { width: size.width, height: size.height } });
        await context.addInitScript(({ key, viewKey, saveText }) => {
          window.localStorage.setItem(key, saveText);
          window.localStorage.setItem(viewKey, 'adventure');
        }, { key: SAVE_KEY, viewKey: VIEW_KEY, saveText: rawSave });

        const page = await context.newPage();
        page.on('console', msg => { if (msg.type() === 'error') metrics.consoleErrors.push(`[${rId}-${size.suffix}] ${msg.text()}`); });
        page.on('pageerror', err => { metrics.pageErrors.push(`[${rId}-${size.suffix}] ${err.message || String(err)}`); });

        await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
        await enterAdventure(page);
        await page.waitForTimeout(300);

        const layout = await measureAdventureLayout(page);
        const key = `${rId}-${size.suffix}`;
        metrics.usefulWorldRatios[key] = Number(layout.usefulRatio.toFixed(4));
        for (const c of layout.collisions) metrics.collisions.push({ screen: key, ...c });
        for (const f of layout.hitTargetFailures) metrics.hitTargetFailures.push({ screen: key, ...f });
        if (!layout.heroVisibleCheck?.ok) metrics.heroVisibilityFailures.push({ screen: key, ...layout.heroVisibleCheck });
        if (layout.minimapClipped) metrics.minimapClipped.push({ screen: key, text: layout.minimapLabel });

        const filename = `${rId}-${size.suffix}.png`;
        await page.screenshot({ path: path.join(OUTPUT_DIR, filename) });
        console.log(`Saved ${filename} (useful: ${(layout.usefulRatio * 100).toFixed(1)}%, collisions: ${layout.collisions.length}, hitFails: ${layout.hitTargetFailures.length}, minimap: "${layout.minimapLabel}", clipped: ${layout.minimapClipped})`);
        metrics.mobileCaptured++;
        await context.close();
      }
    }

    // 3. Multi-frame Motion Strips (idle world ~200ms apart)
    console.log('\n--- Capturing Multi-Frame Motion Strips (Idle) ---');
    {
      const state = buildAdventureState({ age: 0, worldId: 'grasslands', reducedMotion: false });
      const rawSave = encode(state, data);
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      await context.addInitScript(({ key, viewKey, saveText }) => {
        window.localStorage.setItem(key, saveText);
        window.localStorage.setItem(viewKey, 'adventure');
      }, { key: SAVE_KEY, viewKey: VIEW_KEY, saveText: rawSave });

      const page = await context.newPage();
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await enterAdventure(page);
      await page.waitForTimeout(400);
      const idleLayout = await measureAdventureLayout(page);
      if (!idleLayout.heroVisibleCheck?.ok) metrics.heroVisibilityFailures.push({ screen: 'motion-idle-frame1', ...idleLayout.heroVisibleCheck });

      await page.screenshot({ path: path.join(OUTPUT_DIR, 'motion-idle-frame1.png') });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'motion-idle-frame2.png') });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'motion-idle-frame3.png') });
      console.log('Saved motion-idle-frame1.png, frame2.png, frame3.png');
      metrics.motionFramesCaptured += 3;
      await context.close();
    }

    // 4. Interaction States
    console.log('\n--- Capturing Interaction States ---');
    // 4a. Route Preview (clickable shrine or cache) at 1280x720 and 825x375
    for (const vp of [{ width: 1280, height: 720, tag: '1280x720', capture: true }, { width: 825, height: 375, tag: '825x375', capture: false }]) {
      const state = buildAdventureState({ age: 0, worldId: 'grasslands', moves: 10 });
      const rawSave = encode(state, data);
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      await context.addInitScript(({ key, viewKey, saveText }) => {
        window.localStorage.setItem(key, saveText);
        window.localStorage.setItem(viewKey, 'adventure');
      }, { key: SAVE_KEY, viewKey: VIEW_KEY, saveText: rawSave });

      const page = await context.newPage();
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await enterAdventure(page);
      await page.waitForTimeout(300);

      await page.evaluate(() => {
        const target = document.querySelector('#world g[data-site-id="shrine"], #world g[data-site-id="ruin"], #world g[data-adventure-anchor]');
        if (target) target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      });
      await page.waitForSelector('.adventure-route-pill[data-edge-confirm-route]', { timeout: 5000 });
      await page.waitForTimeout(200);
      const chevronCount = await page.locator('[data-route-chevron]').count();
      const dockConfirmVisible = await page.locator('#dock [data-choice="confirm-route"]').isVisible().catch(() => false);
      if (chevronCount < 1) throw new Error('Route preview rendered 0 chevron steps');
      if (dockConfirmVisible) throw new Error('Duplicate dock confirm-route button is still visible');

      const layout = await measureAdventureLayout(page);
      for (const c of layout.collisions) metrics.collisions.push({ screen: `route-preview-${vp.tag}`, ...c });
      for (const f of layout.hitTargetFailures) metrics.hitTargetFailures.push({ screen: `route-preview-${vp.tag}`, ...f });

      if (vp.capture) {
        await page.screenshot({ path: path.join(OUTPUT_DIR, 'interaction-route-preview.png') });
        console.log(`Saved interaction-route-preview.png (chevrons: ${chevronCount}, dockConfirmVisible: ${dockConfirmVisible}, collisions: ${layout.collisions.length}, hitFails: ${layout.hitTargetFailures.length})`);
        metrics.interactionsCaptured++;
      } else {
        console.log(`Checked route-preview-${vp.tag} (collisions: ${layout.collisions.length}, hitFails: ${layout.hitTargetFailures.length})`);
      }
      await context.close();
    }

    // 4b. Mid-Travel Gallop Motion Strip (real movement + verified hero displacement)
    {
      const state = buildAdventureState({ age: 0, worldId: 'grasslands', moves: 10 });
      const rawSave = encode(state, data);
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      await context.addInitScript(({ key, viewKey, saveText }) => {
        window.localStorage.setItem(key, saveText);
        window.localStorage.setItem(viewKey, 'adventure');
      }, { key: SAVE_KEY, viewKey: VIEW_KEY, saveText: rawSave });

      const page = await context.newPage();
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await enterAdventure(page);
      await page.waitForTimeout(250);

      // Find an open reachable cell at least 3 Manhattan tiles away so travel lasts >=1.3s
      const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], state.seed);
      const map = adventureMap(geo);
      const start = [state.adventure.x, state.adventure.y];
      let targetCell = null;
      for (const site of geo.sites) {
        if (site.id === 'town') continue;
        try {
          const r = routeTo(map, start, site.approach);
          if (r.cells.length >= 3 && r.cost <= state.adventure.moves) {
            targetCell = site.approach;
            break;
          }
        } catch { /* skip unreachable */ }
      }
      if (!targetCell) {
        for (let y = 0; y < geo.rows && !targetCell; y += 1) {
          for (let x = 0; x < geo.cols && !targetCell; x += 1) {
            if (Math.abs(x - start[0]) + Math.abs(y - start[1]) < 3) continue;
            try {
              const r = routeTo(map, start, [x, y]);
              if (r.cells.length >= 3 && r.cost <= state.adventure.moves) targetCell = [x, y];
            } catch { /* skip */ }
          }
        }
      }
      if (!targetCell) throw new Error('No reachable multi-step travel cell found');

      await page.evaluate(([tx, ty]) => {
        const cell = document.querySelector(`[data-adventure-cell="${tx},${ty}"]`);
        if (cell) cell.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      }, targetCell);
      await page.waitForSelector('.adventure-route-pill[data-edge-confirm-route]', { timeout: 5000 });
      await page.locator('.adventure-route-pill[data-edge-confirm-route]').click();

      const heroPos = () => page.evaluate(() => {
        const el = document.querySelector('[data-live-hero] [data-map-marker="traveler"]') || document.querySelector('[data-live-hero]');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: Number((r.left + r.width * 0.5).toFixed(2)), y: Number((r.top + r.height * 0.5).toFixed(2)) };
      });

      await page.waitForTimeout(90);
      const f1 = await heroPos();
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'motion-travel-frame1.png') });
      await page.waitForTimeout(160);
      const f2 = await heroPos();
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'motion-travel-frame2.png') });
      await page.waitForTimeout(160);
      const f3 = await heroPos();
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'motion-travel-frame3.png') });

      const d12 = f1 && f2 ? Math.hypot(f2.x - f1.x, f2.y - f1.y) : 0;
      const d23 = f2 && f3 ? Math.hypot(f3.x - f2.x, f3.y - f2.y) : 0;
      const d13 = f1 && f3 ? Math.hypot(f3.x - f1.x, f3.y - f1.y) : 0;
      metrics.travelMotionCheck = { targetCell, f1, f2, f3, d12: Number(d12.toFixed(2)), d23: Number(d23.toFixed(2)), d13: Number(d13.toFixed(2)) };
      if (d12 < 1 || d23 < 1 || d13 < 2) {
        throw new Error(`Mid-travel hero did not move across frames 1->2->3: ${JSON.stringify(metrics.travelMotionCheck)}`);
      }
      console.log(`Saved motion-travel-frame1..3.png (displacements px: 1->2=${d12.toFixed(1)}, 2->3=${d23.toFixed(1)})`);
      metrics.motionFramesCaptured += 3;
      await context.close();
    }

    // 4c. Real Cache Supplies Collection + Verified Balance Increment
    {
      const state = buildAdventureState({ age: 0, worldId: 'grasslands', atCache: true });
      const rawSave = encode(state, data);
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      await context.addInitScript(({ key, viewKey, saveText }) => {
        window.localStorage.setItem(key, saveText);
        window.localStorage.setItem(viewKey, 'adventure');
      }, { key: SAVE_KEY, viewKey: VIEW_KEY, saveText: rawSave });

      const page = await context.newPage();
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await enterAdventure(page);
      await page.waitForTimeout(250);

      const beforeInfo = await page.evaluate(() => {
        const snap = window.rebornSnapshot();
        const collectBtn = document.querySelector('[data-choice^="edge-collect:"]');
        const cacheId = collectBtn?.dataset?.choice?.split(':')[1] || '';
        const domText = document.querySelector(`#resources [data-resource="${cacheId}"] .amount`)?.textContent || '';
        return {
          cacheId,
          snapBefore: cacheId ? Number(snap.resources?.[cacheId] ?? 0) : 0,
          domBefore: Number(String(domText).replace(/[^0-9.-]/g, '')),
        };
      });
      if (!beforeInfo.cacheId) throw new Error('Hero atCache did not expose edge-collect button for real cache');

      await page.locator(`[data-choice="edge-collect:${beforeInfo.cacheId}"]`).click();
      await page.waitForTimeout(220);

      const afterInfo = await page.evaluate(cacheId => {
        const snap = window.rebornSnapshot();
        const domText = document.querySelector(`#resources [data-resource="${cacheId}"] .amount`)?.textContent || '';
        const rewardEl = document.querySelector('[data-world-reward]');
        const chipPulse = document.querySelector(`#resources [data-resource="${cacheId}"]`)?.classList?.contains('is-reward-pulse') || false;
        return {
          snapAfter: Number(snap.resources?.[cacheId] ?? 0),
          domAfter: Number(String(domText).replace(/[^0-9.-]/g, '')),
          rewardText: rewardEl?.getAttribute('data-world-reward-text') || '',
          chipPulse,
        };
      }, beforeInfo.cacheId);

      metrics.cacheCollection = { ...beforeInfo, ...afterInfo };
      if (!(afterInfo.snapAfter > beforeInfo.snapBefore && afterInfo.domAfter > beforeInfo.domBefore)) {
        throw new Error(`Cache pickup did not increment state & DOM balance: ${JSON.stringify(metrics.cacheCollection)}`);
      }
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'interaction-cache-pickup.png') });
      console.log(`Saved interaction-cache-pickup.png (${beforeInfo.cacheId}: ${beforeInfo.snapBefore} -> ${afterInfo.snapAfter}, reward: "${afterInfo.rewardText}")`);
      metrics.interactionsCaptured++;
      await context.close();
    }

    // 4d. Shrine Visit & Blessing Offer (1280x720 + 825x375 layout check)
    for (const vp of [{ width: 1280, height: 720, tag: '1280x720', capture: true }, { width: 825, height: 375, tag: '825x375', capture: false }]) {
      const state = buildAdventureState({ age: 0, worldId: 'grasslands', approachSiteId: 'shrine' });
      const rawSave = encode(state, data);
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      await context.addInitScript(({ key, viewKey, saveText }) => {
        window.localStorage.setItem(key, saveText);
        window.localStorage.setItem(viewKey, 'adventure');
      }, { key: SAVE_KEY, viewKey: VIEW_KEY, saveText: rawSave });

      const page = await context.newPage();
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await enterAdventure(page);
      await page.waitForTimeout(300);
      const layout = await measureAdventureLayout(page);
      for (const c of layout.collisions) metrics.collisions.push({ screen: `shrine-visit-${vp.tag}`, ...c });
      for (const f of layout.hitTargetFailures) metrics.hitTargetFailures.push({ screen: `shrine-visit-${vp.tag}`, ...f });
      if (vp.capture) {
        await page.screenshot({ path: path.join(OUTPUT_DIR, 'interaction-shrine-visit.png') });
        console.log(`Saved interaction-shrine-visit.png (collisions: ${layout.collisions.length}, hitFails: ${layout.hitTargetFailures.length})`);
        metrics.interactionsCaptured++;
      } else {
        console.log(`Checked shrine-visit-${vp.tag} (collisions: ${layout.collisions.length}, hitFails: ${layout.hitTargetFailures.length})`);
      }
      await context.close();
    }

    // 4e. Guard Engagement
    {
      const state = buildAdventureState({ age: 0, worldId: 'grasslands', pendingGuard: true });
      const rawSave = encode(state, data);
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      await context.addInitScript(({ key, viewKey, saveText }) => {
        window.localStorage.setItem(key, saveText);
        window.localStorage.setItem(viewKey, 'adventure');
      }, { key: SAVE_KEY, viewKey: VIEW_KEY, saveText: rawSave });

      const page = await context.newPage();
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await enterAdventure(page);
      await page.waitForTimeout(300);
      const layout = await measureAdventureLayout(page);
      for (const c of layout.collisions) metrics.collisions.push({ screen: 'guard-engagement-1280x720', ...c });
      for (const f of layout.hitTargetFailures) metrics.hitTargetFailures.push({ screen: 'guard-engagement-1280x720', ...f });
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'interaction-guard-engagement.png') });
      console.log(`Saved interaction-guard-engagement.png (collisions: ${layout.collisions.length}, hitFails: ${layout.hitTargetFailures.length})`);
      metrics.interactionsCaptured++;
      await context.close();
    }

    // 4f. End Day Pulse (moves = 0)
    {
      const state = buildAdventureState({ age: 0, worldId: 'grasslands', moves: 0 });
      const rawSave = encode(state, data);
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      await context.addInitScript(({ key, viewKey, saveText }) => {
        window.localStorage.setItem(key, saveText);
        window.localStorage.setItem(viewKey, 'adventure');
      }, { key: SAVE_KEY, viewKey: VIEW_KEY, saveText: rawSave });

      const page = await context.newPage();
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await enterAdventure(page);
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'interaction-end-day-pulse.png') });
      console.log('Saved interaction-end-day-pulse.png');
      metrics.interactionsCaptured++;
      await context.close();
    }

    // 4g. Reduced Motion ON (static shroud remains visible)
    {
      const state = buildAdventureState({ age: 0, worldId: 'grasslands', reducedMotion: true });
      const rawSave = encode(state, data);
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      await context.addInitScript(({ key, viewKey, saveText }) => {
        window.localStorage.setItem(key, saveText);
        window.localStorage.setItem(viewKey, 'adventure');
      }, { key: SAVE_KEY, viewKey: VIEW_KEY, saveText: rawSave });

      const page = await context.newPage();
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await enterAdventure(page);
      await page.waitForTimeout(350);
      const shroudPixels = await page.evaluate(() => {
        const c = document.querySelector('#adventure-fx');
        if (!c) return 0;
        const ctx = c.getContext('2d');
        const w = c.width;
        const h = c.height;
        if (!w || !h) return 0;
        const data = ctx.getImageData(0, 0, Math.min(w, 240), Math.min(h, 180)).data;
        let nonZero = 0;
        for (let i = 3; i < data.length; i += 4) if (data[i] > 5) nonZero += 1;
        return nonZero;
      });
      if (shroudPixels === 0) throw new Error('Static frontier shroud disappeared under reducedMotion');
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'reduced-motion-on.png') });
      console.log(`Saved reduced-motion-on.png (nonZero shroud pixels sample: ${shroudPixels})`);
      metrics.interactionsCaptured++;
      await context.close();
    }

    // 4h. Return passage edge pill check on tundra (desktop + compact 933x424 + 825x375)
    for (const vp of [{ width: 1280, height: 720, tag: '1280x720' }, { width: 933, height: 424, tag: '933x424' }, { width: 825, height: 375, tag: '825x375' }]) {
      const state = buildAdventureState({ age: 0, worldId: 'tundra' });
      const rawSave = encode(state, data);
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      await context.addInitScript(({ key, viewKey, saveText }) => {
        window.localStorage.setItem(key, saveText);
        window.localStorage.setItem(viewKey, 'adventure');
      }, { key: SAVE_KEY, viewKey: VIEW_KEY, saveText: rawSave });

      const page = await context.newPage();
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await enterAdventure(page);
      await page.waitForTimeout(250);
      const layout = await measureAdventureLayout(page);
      const edgePillCount = await page.locator('button.adventure-edge-pill').count();
      if (edgePillCount < 1) throw new Error(`Return passage pill not visible at tundra entrance (${vp.tag})`);
      for (const c of layout.collisions) metrics.collisions.push({ screen: `tundra-entrance-${vp.tag}`, ...c });
      for (const f of layout.hitTargetFailures) metrics.hitTargetFailures.push({ screen: `tundra-entrance-${vp.tag}`, ...f });
      metrics.returnPassageCheck = { ...(metrics.returnPassageCheck || {}), [vp.tag]: { edgePillCount, collisions: layout.collisions.length, hitFails: layout.hitTargetFailures.length } };
      await context.close();
    }
  } finally {
    await browser.close();
    if (serverProc && serverProc.exitCode === null) {
      serverProc.kill();
      await new Promise(resolve => {
        serverProc.once('exit', resolve);
        setTimeout(resolve, 2000);
      });
    }
  }

  fs.writeFileSync(path.join(OUTPUT_DIR, 'capture-metrics.json'), JSON.stringify(metrics, null, 2), 'utf8');

  const failures = [];
  if (metrics.consoleErrors.length) failures.push(`consoleErrors(${metrics.consoleErrors.length})`);
  if (metrics.pageErrors.length) failures.push(`pageErrors(${metrics.pageErrors.length})`);
  if (metrics.collisions.length) failures.push(`collisions(${metrics.collisions.length}): ${JSON.stringify(metrics.collisions.slice(0, 6))}`);
  if (metrics.hitTargetFailures.length) failures.push(`hitTargetFailures(${metrics.hitTargetFailures.length}): ${JSON.stringify(metrics.hitTargetFailures.slice(0, 6))}`);
  if (metrics.heroVisibilityFailures.length) failures.push(`heroVisibilityFailures(${metrics.heroVisibilityFailures.length}): ${JSON.stringify(metrics.heroVisibilityFailures.slice(0, 6))}`);
  if (metrics.minimapClipped.length) failures.push(`minimapClipped(${metrics.minimapClipped.length})`);
  if (failures.length) {
    throw new Error(`Verification audit failed:\n- ${failures.join('\n- ')}`);
  }

  console.log(`\nVerification capture completed cleanly: ${metrics.realmsCaptured} realms, ${metrics.mobileCaptured} mobile, ${metrics.motionFramesCaptured} motion, ${metrics.interactionsCaptured} interactions, 0 collisions, 0 hit-target failures.`);
}

main().catch(err => {
  console.error('Verification failed:', err);
  process.exit(1);
});
