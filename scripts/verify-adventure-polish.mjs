import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import net from 'node:net';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import data from '../src/data/reference-data.json' with { type: 'json' };
import adventureWorlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import { newCampaign, command, dailyMoves } from '../src/core/campaign.js';
import { adventureGeometryForWorld, adventureMap, routeTo } from '../src/core/navigation.js';
import { SAVE_KEY, VIEW_KEY, encode } from '../src/core/save.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT_DIR = path.resolve(ROOT, 'qa', 'adventure-polish-20261208');

async function loadPlaywrightChromium() {
  try {
    const pw = await import('playwright');
    if (pw?.chromium) return pw.chromium;
  } catch { /* fall through */ }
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

function buildAdventureState({ age = 0, worldId = 'grasslands', classType = 'knight', seed = 5501, moves = null, strongArmy = false }) {
  const now = Date.now();
  let state = newCampaign(contract, data, now, seed, worldId);
  state = command(state, { id: 'init-class', type: 'SET_CLASS', payload: { class: classType } }, state.clock, data);
  state.age = age;
  state.hero.skills.logistics = 3;
  state.hero.equip.boots = { kind: 'gear', slot: 'boots', age: 7, quality: 3, id: 'boots-7' };
  if (strongArmy) {
    for (const stack of state.army) {
      stack.age = 2;
      stack.count = 40;
    }
  }
  state = command(state, { id: 'init-enter', type: 'ENTER_ADVENTURE', payload: {} }, state.clock, data);
  state.clock = Date.now();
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
      labelNodes.push({
        selector: `#labels span("${el.textContent?.trim() || ''}")`,
        text: el.textContent?.trim() || '',
        clipped: el.scrollWidth > el.clientWidth + 1,
        el,
        rect,
      });
    }

    const collisions = [];
    const checkPair = (a, b) => {
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) return;
      const ix = Math.max(0, Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left));
      const iy = Math.max(0, Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top));
      if (ix >= 1 && iy >= 1 && ix * iy >= 1) {
        collisions.push({
          a: a.selector,
          b: b.selector,
          overlapWidth: Number(ix.toFixed(2)),
          overlapHeight: Number(iy.toFixed(2)),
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

    return {
      collisions,
      hitTargetFailures,
      labels: labelNodes.map(n => ({ text: n.text, clipped: n.clipped })),
    };
  });
}

async function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const port = await getFreePort();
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
  const chromium = await loadPlaywrightChromium();
  const browser = await chromium.launch({
    headless: true,
    ...(chromePath ? { executablePath: chromePath } : {}),
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  const metrics = {
    consoleErrors: [],
    pageErrors: [],
    collisions: [],
    hitTargetFailures: [],
    archipelagoLabelCheck: null,
    motionTravelCheck: null,
    regionTransitionCheck: null,
    comparisons: [],
  };

  try {
    // 1. Capture required realms + comparison realms at 1280x720
    const captureRealms = [
      { id: 'grasslands', filename: '01-grasslands-1280x720.png' },
      { id: 'tundra', filename: '_tmp-02-tundra-1280x720.png' },
      { id: 'haunted-marsh', filename: '03-haunted-marsh-1280x720.png' },
      { id: 'desert-volcano', filename: '_tmp-04-desert-volcano-1280x720.png' },
      { id: 'underworld', filename: '_tmp-05-underworld-1280x720.png' },
      { id: 'feywild', filename: '_tmp-06-feywild-1280x720.png' },
      { id: 'archipelago', filename: '07-archipelago-1280x720.png' },
      { id: 'sunken-jungle', filename: '12-sunken-jungle-1280x720.png' },
    ];

    for (const r of captureRealms) {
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
      await page.waitForTimeout(450);

      const layout = await measureAdventureLayout(page);
      for (const c of layout.collisions) metrics.collisions.push({ screen: r.id, ...c });
      for (const f of layout.hitTargetFailures) metrics.hitTargetFailures.push({ screen: r.id, ...f });

      if (r.id === 'archipelago') {
        // Check hero spawns at [7, 4] (dry sunlit beach), not [10, 4]
        const snap = await page.evaluate(() => window.rebornSnapshot());
        if (snap.adventure?.x !== 7 || snap.adventure?.y !== 4) {
          throw new Error(`Archipelago spawn expected [7,4], got [${snap.adventure?.x},${snap.adventure?.y}]`);
        }
        await page.screenshot({ path: path.join(OUTPUT_DIR, r.filename) });
        console.log(`Captured ${r.filename} (collisions: ${layout.collisions.length}, hitFails: ${layout.hitTargetFailures.length})`);

        // Ride across harbor-sandbar to [9, 4] to discover Highland Ascent Portal and verify full label is not truncated
        await page.evaluate(() => {
          const cell = document.querySelector('[data-adventure-cell="9,4"]');
          if (cell) cell.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        });
        await page.waitForSelector('.adventure-route-pill[data-edge-confirm-route]', { timeout: 5000 });
        await page.locator('.adventure-route-pill[data-edge-confirm-route]').click();
        await page.waitForSelector('.adventure-edge-card', { timeout: 8000 });
        await page.waitForTimeout(250);
        const exitLayout = await measureAdventureLayout(page);
        for (const c of exitLayout.collisions) metrics.collisions.push({ screen: 'archipelago-exit-discovered', ...c });
        for (const f of exitLayout.hitTargetFailures) metrics.hitTargetFailures.push({ screen: 'archipelago-exit-discovered', ...f });
        const portalLbl = exitLayout.labels.find(l => l.text.includes('Highland Ascent Portal'));
        metrics.archipelagoLabelCheck = portalLbl || { missing: true, labels: exitLayout.labels };
        if (!portalLbl || portalLbl.clipped || !portalLbl.text.includes('Highland Ascent Portal · sealed')) {
          throw new Error(`Archipelago exit label clipped or incomplete: ${JSON.stringify(metrics.archipelagoLabelCheck)}`);
        }
        await page.screenshot({ path: path.join(OUTPUT_DIR, '07-archipelago-exit-label-1280x720.png') });
        console.log(`Verified Archipelago exit label un-truncated: "${portalLbl.text}" (clipped: ${portalLbl.clipped})`);
        await context.close();
        continue;
      }

      await page.screenshot({ path: path.join(OUTPUT_DIR, r.filename) });
      console.log(`Captured ${r.filename} (collisions: ${layout.collisions.length}, hitFails: ${layout.hitTargetFailures.length})`);
      await context.close();
    }

    // 2. Travel Motion Strip + Deferred Destination Site Card Check (0 cards mid-travel, 1 card on arrival)
    {
      const state = buildAdventureState({ age: 0, worldId: 'grasslands', moves: 20 });
      const rawSave = encode(state, data);
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      await context.addInitScript(({ key, viewKey, saveText }) => {
        window.localStorage.setItem(key, saveText);
        window.localStorage.setItem(viewKey, 'adventure');
      }, { key: SAVE_KEY, viewKey: VIEW_KEY, saveText: rawSave });

      const page = await context.newPage();
      page.on('console', msg => { if (msg.type() === 'error') metrics.consoleErrors.push(`[motion] ${msg.text()}`); });
      page.on('pageerror', err => { metrics.pageErrors.push(`[motion] ${err.message || String(err)}`); });

      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await enterAdventure(page);
      await page.waitForTimeout(300);

      // Find a reachable site (e.g., ruin or shrine) >= 3 steps away so travel has clear motion and triggers an arrival site card!
      const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], state.seed);
      const map = adventureMap(geo);
      const start = [state.adventure.x, state.adventure.y];
      let targetSite = null;
      for (const id of ['ruin', 'dwelling', 'shrine']) {
        const site = geo.sites.find(s => s.id === id);
        if (!site) continue;
        try {
          const r = routeTo(map, start, site.approach);
          if (r.cells.length >= 3 && r.cost <= state.adventure.moves) {
            targetSite = { id, cell: site.approach, steps: r.cells.length };
            break;
          }
        } catch { /* skip */ }
      }
      if (!targetSite) throw new Error('Could not find site >= 3 steps away for arrival card check');

      await page.evaluate(([tx, ty]) => {
        const cell = document.querySelector(`[data-adventure-cell="${tx},${ty}"]`);
        if (cell) cell.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      }, targetSite.cell);
      await page.waitForSelector('.adventure-route-pill[data-edge-confirm-route]', { timeout: 5000 });
      await page.locator('.adventure-route-pill[data-edge-confirm-route]').click();

      const sampleFrame = () => page.evaluate(() => {
        const el = document.querySelector('[data-live-hero] [data-map-marker="traveler"]') || document.querySelector('[data-live-hero]');
        const r = el ? el.getBoundingClientRect() : null;
        return {
          pos: r ? { x: Number((r.left + r.width * 0.5).toFixed(2)), y: Number((r.top + r.height * 0.5).toFixed(2)) } : null,
          edgeCards: document.querySelectorAll('.adventure-edge-card').length,
        };
      });

      await page.waitForTimeout(90);
      const s1 = await sampleFrame();
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'motion-travel-frame1.png') });
      await page.waitForTimeout(160);
      const s2 = await sampleFrame();
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'motion-travel-frame2.png') });
      await page.waitForTimeout(160);
      const s3 = await sampleFrame();
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'motion-travel-frame3.png') });

      if (s1.edgeCards !== 0 || s2.edgeCards !== 0 || s3.edgeCards !== 0) {
        throw new Error(`Premature .adventure-edge-card rendered during travelMotion: ${JSON.stringify([s1, s2, s3])}`);
      }
      const d12 = s1.pos && s2.pos ? Math.hypot(s2.pos.x - s1.pos.x, s2.pos.y - s1.pos.y) : 0;
      const d23 = s2.pos && s3.pos ? Math.hypot(s3.pos.x - s2.pos.x, s3.pos.y - s2.pos.y) : 0;
      const d13 = s1.pos && s3.pos ? Math.hypot(s3.pos.x - s1.pos.x, s3.pos.y - s1.pos.y) : 0;
      if (d12 < 1 || d23 < 1 || d13 < 2) {
        throw new Error(`Hero did not displace across travel frames: d12=${d12}, d23=${d23}, d13=${d13}`);
      }

      // Now wait for arrival card to appear once travelMotion settles!
      await page.waitForSelector('.adventure-edge-card', { timeout: 10000 });
      await page.waitForTimeout(150);
      const arrivalCards = await page.locator('.adventure-edge-card').count();
      const arrivalLayout = await measureAdventureLayout(page);
      for (const c of arrivalLayout.collisions) metrics.collisions.push({ screen: 'motion-travel-arrived', ...c });
      for (const f of arrivalLayout.hitTargetFailures) metrics.hitTargetFailures.push({ screen: 'motion-travel-arrived', ...f });
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'motion-travel-arrived.png') });

      metrics.motionTravelCheck = {
        targetSite,
        s1,
        s2,
        s3,
        d12: Number(d12.toFixed(2)),
        d23: Number(d23.toFixed(2)),
        d13: Number(d13.toFixed(2)),
        arrivalCards,
      };
      console.log(`Verified travel motion & deferred site card: mid-travel cards=[0,0,0], arrival cards=${arrivalCards}, disp=${d13.toFixed(1)}px`);
      await context.close();
    }

    // 3. Real Region-Transition Playthrough: Grasslands -> Defeat Riverlands Guardian -> Glacial Pass Arch -> Frostpeak Tundra -> Reload Persistence
    {
      const state = buildAdventureState({ age: 2, worldId: 'grasslands', moves: 30, strongArmy: true });
      const rawSave = encode(state, data);
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      await context.addInitScript(({ key, viewKey, saveText }) => {
        if (!window.localStorage.getItem(key)) {
          window.localStorage.setItem(key, saveText);
          window.localStorage.setItem(viewKey, 'adventure');
        }
      }, { key: SAVE_KEY, viewKey: VIEW_KEY, saveText: rawSave });

      const page = await context.newPage();
      page.on('console', msg => { if (msg.type() === 'error') metrics.consoleErrors.push(`[region-transition] ${msg.text()}`); });
      page.on('pageerror', err => { metrics.pageErrors.push(`[region-transition] ${err.message || String(err)}`); });

      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await enterAdventure(page);
      await page.waitForTimeout(250);

      const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], state.seed);
      const guardCell = geo.anchors['guard-ruin'].map(Math.floor);

      // Step 3a: Ride to guard-ruin
      await page.evaluate(([gx, gy]) => {
        const cell = document.querySelector(`[data-adventure-cell="${gx},${gy}"]`);
        if (cell) cell.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      }, guardCell);
      await page.waitForSelector('.adventure-route-pill[data-edge-confirm-route]', { timeout: 5000 });
      await page.locator('.adventure-route-pill[data-edge-confirm-route]').click();
      await page.waitForSelector('[data-choice="edge-begin-encounter"]', { timeout: 10000 });

      // Step 3b: Begin encounter -> Auto-battle -> Settle
      await page.locator('[data-choice="edge-begin-encounter"]').click();
      await page.waitForSelector('#app[data-view="tactical"]', { timeout: 8000 });
      await page.waitForTimeout(200);
      await page.locator('[data-choice="inspect:tactical"]').click();
      await page.waitForSelector('[data-choice="tactical-more:auto"]', { timeout: 5000 });
      await page.locator('[data-choice="tactical-more:auto"]').click();
      await page.waitForSelector('[data-choice="result:tactical"]', { timeout: 10000 });
      await page.locator('[data-choice="result:tactical"]').click();
      await page.waitForSelector('#app[data-view="adventure"]', { timeout: 8000 });
      await page.waitForTimeout(250);

      // Step 3c: Ride to Glacial Pass Arch [1, 3]
      await page.evaluate(() => {
        const cell = document.querySelector('[data-adventure-cell="1,3"]');
        if (cell) cell.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      });
      await page.waitForSelector('.adventure-route-pill[data-edge-confirm-route]', { timeout: 5000 });
      await page.locator('.adventure-route-pill[data-edge-confirm-route]').click();
      await page.waitForSelector('[data-choice="edge-travel-next"]', { timeout: 10000 });

      // Step 3d: Travel into Frostpeak Tundra
      await page.locator('[data-choice="edge-travel-next"]').click();
      await page.waitForFunction(() => window.rebornSnapshot?.()?.adventureWorldId === 'tundra', { timeout: 8000 });

      // Step 3e: Reload page and verify Frostpeak Tundra state persists cleanly!
      await page.reload({ waitUntil: 'networkidle' });
      await enterAdventure(page);
      await page.waitForTimeout(450);

      const postReload = await page.evaluate(() => window.rebornSnapshot());
      if (postReload?.adventureWorldId !== 'tundra') {
        throw new Error(`Expected tundra after reload, got ${postReload?.adventureWorldId}`);
      }
      const layout = await measureAdventureLayout(page);
      for (const c of layout.collisions) metrics.collisions.push({ screen: 'region-transition-tundra', ...c });
      for (const f of layout.hitTargetFailures) metrics.hitTargetFailures.push({ screen: 'region-transition-tundra', ...f });

      await page.screenshot({ path: path.join(OUTPUT_DIR, 'region-transition-tundra-arrival.png') });
      metrics.regionTransitionCheck = {
        guardCell,
        postReloadWorld: postReload.adventureWorldId,
        postReloadPos: [postReload.adventure?.x, postReload.adventure?.y],
      };
      console.log(`Verified real region transition & reload persistence -> ${postReload.adventureWorldId} at [${postReload.adventure?.x},${postReload.adventure?.y}]`);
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

  // 4. Generate 6 side-by-side comparison sheets (mock left, live 1280x720 right)
  const comparisonScript = `
import os, json
from PIL import Image, ImageDraw
ROOT = r"${ROOT.replace(/\\/g, '\\\\')}"
OUT = r"${OUTPUT_DIR.replace(/\\/g, '\\\\')}"
MOCK_DIR = os.path.join(ROOT, "mock", "03-homm7-vast-adventure-maps-gallery")
pairs = [
    ("comparison-grasslands.png", "01_Vast_Map_Grasslands_Sunny.png", "01-grasslands-1280x720.png", "Grasslands: Target Mock vs Live 1280x720"),
    ("comparison-tundra.png", "02_Vast_Map_Glacial_Tundra_Blizzard.png", "_tmp-02-tundra-1280x720.png", "Frostpeak Tundra: Target Mock vs Live 1280x720"),
    ("comparison-desert-volcano.png", "04_Vast_Map_Desert_Volcanic_Sandstorm.png", "_tmp-04-desert-volcano-1280x720.png", "Desert Volcano: Target Mock vs Live 1280x720"),
    ("comparison-underworld.png", "05_Vast_Map_Subterranean_Underworld_Cavern.png", "_tmp-05-underworld-1280x720.png", "Underworld: Target Mock vs Live 1280x720"),
    ("comparison-feywild.png", "06_Vast_Map_Sylvan_Cherry_Blossom_Feywild.png", "_tmp-06-feywild-1280x720.png", "Sylvan Feywild: Target Mock vs Live 1280x720"),
    ("comparison-sunken-jungle.png", "12_Vast_Map_Sunken_Jungle_Ruins_Ziggurat.png", "12-sunken-jungle-1280x720.png", "Sunken Jungle: Target Mock vs Live 1280x720"),
]
generated = []
for out_name, mock_name, live_name, title in pairs:
    mock_img = Image.open(os.path.join(MOCK_DIR, mock_name)).convert("RGB").resize((1280, 720), Image.Resampling.LANCZOS)
    live_img = Image.open(os.path.join(OUT, live_name)).convert("RGB").resize((1280, 720), Image.Resampling.LANCZOS)
    sheet = Image.new("RGB", (2568, 760), (14, 18, 22))
    sheet.paste(mock_img, (0, 40))
    sheet.paste(live_img, (1288, 40))
    d = ImageDraw.Draw(sheet)
    d.text((20, 12), f"TARGET MOCK ({mock_name})", fill=(240, 223, 173))
    d.text((1308, 12), f"LIVE GAME ({title})", fill=(173, 240, 200))
    sheet.save(os.path.join(OUT, out_name), format="PNG", optimize=True)
    generated.append(out_name)
for tmp in ["_tmp-02-tundra-1280x720.png", "_tmp-04-desert-volcano-1280x720.png", "_tmp-05-underworld-1280x720.png", "_tmp-06-feywild-1280x720.png"]:
    p = os.path.join(OUT, tmp)
    if os.path.exists(p):
        os.remove(p)
print(json.dumps(generated))
`;
  const compOut = execFileSync('python', ['-c', comparisonScript], { encoding: 'utf8' });
  metrics.comparisons = JSON.parse(compOut.trim());

  fs.writeFileSync(path.join(OUTPUT_DIR, 'polish-metrics.json'), JSON.stringify(metrics, null, 2).replace(/\n/g, '\r\n') + '\r\n', 'utf8');

  const failures = [];
  if (metrics.consoleErrors.length) failures.push(`consoleErrors(${metrics.consoleErrors.length}): ${metrics.consoleErrors.join('; ')}`);
  if (metrics.pageErrors.length) failures.push(`pageErrors(${metrics.pageErrors.length}): ${metrics.pageErrors.join('; ')}`);
  if (metrics.collisions.length) failures.push(`collisions(${metrics.collisions.length}): ${JSON.stringify(metrics.collisions.slice(0, 6))}`);
  if (metrics.hitTargetFailures.length) failures.push(`hitTargetFailures(${metrics.hitTargetFailures.length}): ${JSON.stringify(metrics.hitTargetFailures.slice(0, 6))}`);
  if (failures.length) {
    throw new Error(`Polish verification failed:\n- ${failures.join('\n- ')}`);
  }

  console.log('\nPolish verification completed cleanly: 0 collisions, 0 hit-target failures, 0 console/page errors, deferred cards verified, region transition persisted.');
}

main().catch(err => {
  console.error('Polish verification failed:', err);
  process.exit(1);
});
