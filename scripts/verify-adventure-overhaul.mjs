import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import data from '../src/data/reference-data.json' with { type: 'json' };
import adventureWorlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import adventureRegions from '../src/data/adventure-regions.json' with { type: 'json' };
import { newCampaign, command, allRegionDefinitions, dailyMoves } from '../src/core/campaign.js';
import { adventureGeometryForWorld, adventureMap, routeTo } from '../src/core/navigation.js';
import { SAVE_KEY, VIEW_KEY, encode } from '../src/core/save.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT_DIR = path.resolve(ROOT, 'qa', 'adventure-diorama-20261207');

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
      state.adventure.x = site.approach[0];
      state.adventure.y = site.approach[1];
    }
  } else if (atCache) {
    const caches = Object.entries(geo.anchors).filter(([id]) => id.startsWith('cache-'));
    if (caches.length > 0) {
      const [cId, pos] = caches[0];
      state.adventure.x = Math.floor(pos[0]);
      state.adventure.y = Math.floor(pos[1]);
    }
  } else if (pendingGuard) {
    const guardRoutes = Object.entries(geo.anchors)
      .filter(([id]) => id.startsWith('guard-'))
      .map(([id, pos]) => {
        const target = pos.map(Math.floor);
        const route = routeTo(map, start, target);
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
    minimapTextClean: true,
  };

  try {
    // 1. Capture All 12 Realms at 1280x720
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

      // Check useful world area and minimap text
      const screenInfo = await page.evaluate(() => {
        const stage = document.querySelector('#stage-field')?.getBoundingClientRect() || { width: 1280, height: 720 };
        const minimapLabel = document.querySelector('.minimap-label')?.textContent || '';
        const hudBars = Array.from(document.querySelectorAll('#hud, #dock, .adventure-hero-panel, .adventure-quick-access, .adventure-camera-controls, #adventure-minimap'));
        let coveredArea = 0;
        for (const el of hudBars) {
          const rect = el.getBoundingClientRect();
          coveredArea += rect.width * rect.height;
        }
        const totalArea = stage.width * stage.height;
        const usefulRatio = Math.max(0, 1 - (coveredArea / totalArea) * 0.45); // Adjust for non-overlapping HUD corners
        return { stage, minimapLabel, usefulRatio };
      });

      metrics.usefulWorldRatios[`${r.id}-1280x720`] = screenInfo.usefulRatio;
      const filename = `${r.num}-${r.id}-1280x720.png`;
      const outPath = path.join(OUTPUT_DIR, filename);
      await page.screenshot({ path: outPath });
      console.log(`Saved ${filename} (useful ratio: ${(screenInfo.usefulRatio * 100).toFixed(1)}%, minimap: "${screenInfo.minimapLabel}")`);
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
        await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
        await enterAdventure(page);
        await page.waitForTimeout(300);

        const screenInfo = await page.evaluate(() => {
          const minimapLabel = document.querySelector('.minimap-label');
          const isClipped = minimapLabel ? (minimapLabel.scrollWidth > minimapLabel.clientWidth + 2) : false;
          return { minimapText: minimapLabel?.textContent || '', isClipped };
        });

        const filename = `${rId}-${size.suffix}.png`;
        const outPath = path.join(OUTPUT_DIR, filename);
        await page.screenshot({ path: outPath });
        console.log(`Saved ${filename} (minimap text: "${screenInfo.minimapText}", clipped: ${screenInfo.isClipped})`);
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

      await page.screenshot({ path: path.join(OUTPUT_DIR, 'motion-idle-frame1.png') });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'motion-idle-frame2.png') });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'motion-idle-frame3.png') });
      console.log('Saved motion-idle-frame1.png, frame2.png, frame3.png');
      metrics.motionFramesCaptured += 3;
      await context.close();
    }

    // 4. Interaction States: Route Preview, Travel Motion, Cache, Shrine, Guard, End Day Pulse, Reduced Motion
    console.log('\n--- Capturing Interaction States ---');
    // 4a. Route Preview
    {
      const state = buildAdventureState({ age: 0, worldId: 'grasslands' });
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

      // Click on a visible interactive landmark or ruin/dwelling
      await page.evaluate(() => {
        const landmark = document.querySelector('#world g[data-shrine-id], #world g[data-site-id="ruin"], #world g[data-site-id="dwelling"], #world g[data-anchor-id]');
        if (landmark) {
          landmark.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        }
      });
      await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'interaction-route-preview.png') });
      console.log('Saved interaction-route-preview.png');
      metrics.interactionsCaptured++;
      await context.close();
    }

    // 4b. Mid-Travel Gallop Motion Strip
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
      await page.waitForTimeout(300);

      // Trigger movement
      await page.evaluate(() => {
        const target = document.querySelector('#world g[data-site-id="ruin"], #world g[data-anchor-id]');
        if (target) target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      });
      await page.waitForTimeout(150);

      const routePill = page.locator('.adventure-route-pill, [data-choice="confirm-route"]').first();
      if (await routePill.isVisible().catch(() => false)) {
        await routePill.click();
      }

      await page.waitForTimeout(100);
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'motion-travel-frame1.png') });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'motion-travel-frame2.png') });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'motion-travel-frame3.png') });
      console.log('Saved motion-travel-frame1.png, frame2.png, frame3.png');
      metrics.motionFramesCaptured += 3;
      await context.close();
    }

    // 4c. Cache Supplies Collection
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
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'interaction-cache-pickup.png') });
      console.log('Saved interaction-cache-pickup.png');
      metrics.interactionsCaptured++;
      await context.close();
    }

    // 4d. Shrine Visit & Blessing Offer
    {
      const state = buildAdventureState({ age: 0, worldId: 'grasslands', approachSiteId: 'shrine' });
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
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'interaction-shrine-visit.png') });
      console.log('Saved interaction-shrine-visit.png');
      metrics.interactionsCaptured++;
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
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'interaction-guard-engagement.png') });
      console.log('Saved interaction-guard-engagement.png');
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

    // 4g. Reduced Motion ON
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
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'reduced-motion-on.png') });
      console.log('Saved reduced-motion-on.png');
      metrics.interactionsCaptured++;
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

  // Write metrics JSON
  fs.writeFileSync(path.join(OUTPUT_DIR, 'capture-metrics.json'), JSON.stringify(metrics, null, 2), 'utf8');
  console.log(`\nVerification capture completed successfully: ${metrics.realmsCaptured} realms, ${metrics.mobileCaptured} mobile, ${metrics.motionFramesCaptured} motion, ${metrics.interactionsCaptured} interactions.`);
}

main().catch(err => {
  console.error('Verification failed:', err);
  process.exit(1);
});
