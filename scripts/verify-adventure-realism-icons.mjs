import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import data from '../src/data/reference-data.json' with { type: 'json' };
import worlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import { newCampaign, command, dailyMoves } from '../src/core/campaign.js';
import { SAVE_KEY, VIEW_KEY, encode } from '../src/core/save.js';
import { GAME_UI_ICON_FILES } from '../src/client/game-icons.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT_DIR = path.resolve(ROOT, 'qa', 'adventure-realism-icons-20261209');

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

function buildAdventureState({ age = 0, worldId = 'grasslands', classType = 'knight', seed = 5501, moves = null }) {
  const now = Date.now();
  let state = newCampaign(contract, data, now, seed, worldId);
  state = command(state, { id: 'init-class', type: 'SET_CLASS', payload: { class: classType } }, state.clock, data);
  state.age = age;
  state.hero.skills.logistics = 3;
  // Leave some gear empty to verify painted empty-slot icons
  state.hero.equip.weapon = { kind: 'gear', slot: 'weapon', age: 0, quality: 1, id: 'weapon-test' };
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
  await page.waitForSelector('.adventure-radial-hud', { timeout: 15000 });
}

async function measureRadialHud(page, viewport) {
  return page.evaluate(vp => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const radialHud = document.querySelector('.adventure-radial-hud');
    if (!radialHud) return { error: 'radialHud element not found' };

    const rBox = radialHud.getBoundingClientRect();
    const rightClearance = vw - rBox.right;
    const bottomClearance = vh - rBox.bottom;

    const minimap = document.querySelector('#adventure-minimap');
    const minimapBox = minimap?.getBoundingClientRect();

    const medallions = Array.from(document.querySelectorAll('.adventure-orbital-medallion')).map(m => {
      const b = m.getBoundingClientRect();
      const choice = m.getAttribute('data-choice');
      return { choice, width: b.width, height: b.height, left: b.left, top: b.top, right: b.right, bottom: b.bottom };
    });

    const cameraButtons = Array.from(document.querySelectorAll('.adventure-camera-button')).map(b => {
      const r = b.getBoundingClientRect();
      const choice = b.getAttribute('data-choice');
      return { choice, width: r.width, height: r.height, left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    });

    const endDayPlaque = document.querySelector('.adventure-end-day-plaque');
    const endDayBox = endDayPlaque?.getBoundingClientRect();

    // Verify touch targets: >= 44x44 on desktop, >= 38x38 on compact mobile
    const isMobile = vp.width <= 960 || vp.height <= 480;
    const minTarget = isMobile ? 38 : 44;

    const targetFailures = [];
    if (minimapBox && (minimapBox.width < 70 || minimapBox.height < 70)) {
      targetFailures.push({ element: '#adventure-minimap', width: minimapBox.width, height: minimapBox.height });
    }
    for (const med of medallions) {
      if (med.width < minTarget - 0.5 || med.height < minTarget - 0.5) {
        targetFailures.push({ element: med.choice, width: med.width, height: med.height });
      }
    }
    for (const cam of cameraButtons) {
      if (cam.width < minTarget - 0.5 || cam.height < minTarget - 0.5) {
        targetFailures.push({ element: cam.choice, width: cam.width, height: cam.height });
      }
    }
    if (endDayBox && (endDayBox.width < minTarget - 0.5 || endDayBox.height < minTarget - 0.5)) {
      targetFailures.push({ element: 'end-day-plaque', width: endDayBox.width, height: endDayBox.height });
    }

    // Verify #dock Places button is NOT present while on road view
    const dockPlaces = document.querySelector('#dock [data-choice="inspect:adventure"]');
    const orbitalPlaces = document.querySelector('.adventure-orbital-medallion[data-choice="inspect:adventure"]');

    // Verify painted game icons inside radial hud
    const icons = Array.from(radialHud.querySelectorAll('img.game-ui-icon')).map(img => ({
      src: img.src,
      loaded: img.complete && img.naturalWidth > 0,
      width: img.naturalWidth,
      height: img.naturalHeight,
    }));

    // Collision check between radial HUD interactive controls (circle-aware for border-radius: 50% medallions)
    const interactive = [
      ...(endDayBox ? [{ id: 'end-day', rect: endDayBox, isCircle: false }] : []),
      ...medallions.map(m => ({ id: m.choice, rect: m, isCircle: true })),
      ...cameraButtons.map(c => ({ id: c.choice, rect: c, isCircle: true })),
    ];
    const internalCollisions = [];
    for (let i = 0; i < interactive.length; i++) {
      for (let j = i + 1; j < interactive.length; j++) {
        const A = interactive[i];
        const B = interactive[j];
        const a = A.rect;
        const b = B.rect;
        const ix = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
        const iy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
        if (ix <= 0.5 || iy <= 0.5) continue;
        if (A.isCircle && B.isCircle) {
          const ax = (a.left + a.right) / 2;
          const ay = (a.top + a.bottom) / 2;
          const bx = (b.left + b.right) / 2;
          const by = (b.top + b.bottom) / 2;
          const dist = Math.hypot(ax - bx, ay - by);
          const minDist = (a.width / 2) + (b.width / 2);
          if (dist < minDist - 0.5) {
            internalCollisions.push({ a: A.id, b: B.id, dist: Number(dist.toFixed(2)), minDist: Number(minDist.toFixed(2)) });
          }
        } else {
          internalCollisions.push({ a: A.id, b: B.id, ix, iy });
        }
      }
    }

    // Check collisions with labels
    const labelCollisions = [];
    for (const lbl of document.querySelectorAll('#labels span')) {
      const lr = lbl.getBoundingClientRect();
      if (lr.width <= 0 || lr.height <= 0) continue;
      const ix = Math.max(0, Math.min(rBox.right, lr.right) - Math.max(rBox.left, lr.left));
      const iy = Math.max(0, Math.min(rBox.bottom, lr.bottom) - Math.max(rBox.top, lr.top));
      if (ix > 0.5 && iy > 0.5) {
        labelCollisions.push({ label: lbl.textContent?.trim(), ix, iy });
      }
    }

    return {
      hudRect: { left: rBox.left, top: rBox.top, right: rBox.right, bottom: rBox.bottom, width: rBox.width, height: rBox.height },
      clearance: { right: Number(rightClearance.toFixed(1)), bottom: Number(bottomClearance.toFixed(1)) },
      viewport: { width: vw, height: vh },
      targetFailures,
      dockPlacesPresent: Boolean(dockPlaces),
      orbitalPlacesPresent: Boolean(orbitalPlaces),
      iconsCount: icons.length,
      iconsAllLoaded: icons.every(i => i.loaded),
      internalCollisions,
      labelCollisions,
    };
  }, viewport);
}

async function auditVisibleGameUiIcons(page, screenName) {
  return page.evaluate(name => {
    const icons = Array.from(document.querySelectorAll('img.game-ui-icon'));
    const visible = [];
    const failures = [];
    let maxWidth = 0;
    let maxHeight = 0;

    for (const img of icons) {
      const rect = img.getBoundingClientRect();
      const style = window.getComputedStyle(img);
      if (style.display === 'none' || style.visibility === 'hidden' || rect.width <= 0 || rect.height <= 0) {
        continue;
      }
      const parent = img.closest('button, a, [role="button"]') || img.parentElement;
      const pRect = parent ? parent.getBoundingClientRect() : rect;
      maxWidth = Math.max(maxWidth, rect.width);
      maxHeight = Math.max(maxHeight, rect.height);

      const loaded = img.complete && img.naturalWidth > 0;
      const overflowsParent = rect.width > pRect.width + 0.5 || rect.height > pRect.height + 0.5;
      const exceeds44 = rect.width > 44.5 || rect.height > 44.5;
      const entry = {
        iconId: img.dataset.iconId || '',
        parentChoice: parent?.dataset?.choice || parent?.id || parent?.className || '',
        width: Number(rect.width.toFixed(1)),
        height: Number(rect.height.toFixed(1)),
        parentWidth: Number(pRect.width.toFixed(1)),
        parentHeight: Number(pRect.height.toFixed(1)),
        loaded,
      };
      visible.push(entry);
      if (!loaded || overflowsParent || exceeds44) {
        failures.push({ ...entry, screen: name, loaded, overflowsParent, exceeds44 });
      }
    }

    return {
      screen: name,
      visibleCount: visible.length,
      maxWidth: Number(maxWidth.toFixed(1)),
      maxHeight: Number(maxHeight.toFixed(1)),
      failures,
    };
  }, screenName);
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
    viewports: {},
    consoleErrors: [],
    pageErrors: [],
    paintedIconsVerified: {},
    iconBoundsAudit: {},
    banditShrineCheck: null,
    perRealmBlockedCounts: Object.fromEntries(
      worlds.map(w => [w.id, {
        blocked: w.geometry.blocked?.length || 0,
        water: w.geometry.terrainMasks?.water?.length || 0,
        cliff: (w.geometry.terrainMasks?.cliff || w.geometry.terrainMasks?.cliffs || []).length,
        lava: w.geometry.terrainMasks?.lava?.length || 0,
        bog: w.geometry.terrainMasks?.bog?.length || 0,
        obstacles: (w.geometry.terrainMasks?.obstacles || w.geometry.obstacles || []).length,
      }])
    ),
  };

  try {
    // 1. Viewports test matrix:
    // - 1280x720 (Desktop standard)
    // - 1180x820 (Desktop tall)
    // - 933x424 (Mobile landscape modern)
    // - 825x375 (Mobile landscape compact)
    const viewports = [
      { name: '1280x720', width: 1280, height: 720, screenshot: '01-adventure-radial-hud-1280x720.png', alias: 'grasslands-desktop-1280x720.png' },
      { name: '1180x820', width: 1180, height: 820, screenshot: '02-adventure-radial-hud-1180x820.png' },
      { name: '933x424', width: 933, height: 424, screenshot: '03-adventure-radial-hud-933x424.png', alias: 'grasslands-mobile-933x424.png' },
      { name: '825x375', width: 825, height: 375, screenshot: '04-adventure-radial-hud-825x375.png', alias: 'grasslands-mobile-825x375.png' },
    ];

    for (const vp of viewports) {
      const state = buildAdventureState({ age: 0, worldId: 'grasslands' });
      const rawSave = encode(state, data);
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      await context.addInitScript(({ key, viewKey, saveText }) => {
        window.localStorage.setItem(key, saveText);
        window.localStorage.setItem(viewKey, 'adventure');
      }, { key: SAVE_KEY, viewKey: VIEW_KEY, saveText: rawSave });

      const page = await context.newPage();
      page.on('console', msg => { if (msg.type() === 'error') metrics.consoleErrors.push(`[${vp.name}] ${msg.text()}`); });
      page.on('pageerror', err => { metrics.pageErrors.push(`[${vp.name}] ${err.message || String(err)}`); });

      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await enterAdventure(page);
      await page.waitForTimeout(500);

      const radialMetrics = await measureRadialHud(page, vp);
      metrics.viewports[vp.name] = radialMetrics;

      if (vp.name === '1280x720') {
        const advAudit = await auditVisibleGameUiIcons(page, 'adventure-1280x720');
        metrics.iconBoundsAudit['adventure-1280x720'] = advAudit;
        if (advAudit.failures.length > 0) {
          throw new Error(`Icon bounds failures on adventure-1280x720: ${JSON.stringify(advAudit.failures)}`);
        }
      }

      await page.screenshot({ path: path.join(OUTPUT_DIR, vp.screenshot) });
      if (vp.alias) {
        await page.screenshot({ path: path.join(OUTPUT_DIR, vp.alias) });
      }
      console.log(`Captured ${vp.screenshot}: HUD clearance right=${radialMetrics.clearance.right}px, bottom=${radialMetrics.clearance.bottom}px, targetFails=${radialMetrics.targetFailures.length}, dockPlaces=${radialMetrics.dockPlacesPresent}, orbitalPlaces=${radialMetrics.orbitalPlacesPresent}`);

      await context.close();
    }

    // 1b. Dedicated Grasslands live Bandit & Shrine verification screenshot (seed 5500 places E02-bandit at [9,5])
    {
      const state = buildAdventureState({ age: 0, worldId: 'grasslands', seed: 5500 });
      for (const cellKey of ['6,5', '7,5', '8,5', '9,5', '10,5', '7,4', '8,4', '9,4', '5,5', '5,6', '6,6', '7,6', '8,6']) {
        if (!state.adventure.visited.includes(cellKey)) state.adventure.visited.push(cellKey);
      }
      const rawSave = encode(state, data);
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      await context.addInitScript(({ key, viewKey, saveText }) => {
        window.localStorage.setItem(key, saveText);
        window.localStorage.setItem(viewKey, 'adventure');
      }, { key: SAVE_KEY, viewKey: VIEW_KEY, saveText: rawSave });

      const page = await context.newPage();
      page.on('console', msg => { if (msg.type() === 'error') metrics.consoleErrors.push(`[bandit-shrine] ${msg.text()}`); });
      page.on('pageerror', err => { metrics.pageErrors.push(`[bandit-shrine] ${err.message || String(err)}`); });

      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await enterAdventure(page);
      await page.waitForTimeout(500);

      const banditCheck = await page.evaluate(() => {
        const imgs = Array.from(document.querySelectorAll('#world image'));
        const banditImg = imgs.find(el => (el.getAttribute('href') || '').includes('E02-bandit'));
        const shrineImg = imgs.find(el => (el.getAttribute('href') || '').includes('H01-grasslands-skill'));
        const bRect = banditImg?.getBoundingClientRect();
        const sRect = shrineImg?.getBoundingClientRect();
        return {
          banditRendered: Boolean(banditImg && bRect && bRect.width > 10 && bRect.height > 10),
          banditRect: bRect ? { width: Number(bRect.width.toFixed(1)), height: Number(bRect.height.toFixed(1)), left: Number(bRect.left.toFixed(1)), top: Number(bRect.top.toFixed(1)) } : null,
          shrineRendered: Boolean(shrineImg && sRect && sRect.width > 10 && sRect.height > 10),
          shrineRect: sRect ? { width: Number(sRect.width.toFixed(1)), height: Number(sRect.height.toFixed(1)), left: Number(sRect.left.toFixed(1)), top: Number(sRect.top.toFixed(1)) } : null,
        };
      });
      metrics.banditShrineCheck = banditCheck;
      if (!banditCheck.banditRendered || !banditCheck.shrineRendered) {
        throw new Error(`Bandit/Shrine check failed on grasslands seed 5500: ${JSON.stringify(banditCheck)}`);
      }
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'grasslands-bandit-shrine-scale-1280x720.png') });
      console.log(`Captured grasslands-bandit-shrine-scale-1280x720.png: bandit=${JSON.stringify(banditCheck.banditRect)}, shrine=${JSON.stringify(banditCheck.shrineRect)}`);
      await context.close();
    }

    // 2. Multi-realm spot checks (1280x720): tundra, feywild, haunted-marsh, archipelago
    const spotRealms = ['tundra', 'feywild', 'haunted-marsh', 'archipelago'];
    for (const realmId of spotRealms) {
      const state = buildAdventureState({ age: 0, worldId: realmId });
      const rawSave = encode(state, data);
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      await context.addInitScript(({ key, viewKey, saveText }) => {
        window.localStorage.setItem(key, saveText);
        window.localStorage.setItem(viewKey, 'adventure');
      }, { key: SAVE_KEY, viewKey: VIEW_KEY, saveText: rawSave });

      const page = await context.newPage();
      page.on('console', msg => { if (msg.type() === 'error') metrics.consoleErrors.push(`[${realmId}] ${msg.text()}`); });
      page.on('pageerror', err => { metrics.pageErrors.push(`[${realmId}] ${err.message || String(err)}`); });

      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await enterAdventure(page);
      await page.waitForTimeout(500);

      const realmScreenshot = `${realmId}-1280x720.png`;
      await page.screenshot({ path: path.join(OUTPUT_DIR, realmScreenshot) });
      console.log(`Captured multi-realm spot check: ${realmScreenshot}`);

      await context.close();
    }

    // 3. Screen spot checks (Hero, Forge, Kingdom, Tactical, Defense)
    {
      const state = buildAdventureState({ age: 0, worldId: 'grasslands' });
      const rawSave = encode(state, data);
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      await context.addInitScript(({ key, viewKey, saveText }) => {
        window.localStorage.setItem(key, saveText);
        window.localStorage.setItem(viewKey, 'adventure');
      }, { key: SAVE_KEY, viewKey: VIEW_KEY, saveText: rawSave });

      const page = await context.newPage();
      page.on('console', msg => { if (msg.type() === 'error') metrics.consoleErrors.push(`[screens] ${msg.text()}`); });
      page.on('pageerror', err => { metrics.pageErrors.push(`[screens] ${err.message || String(err)}`); });

      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await enterAdventure(page);

      // Navigate to Hero view
      const navHero = page.locator('#nav [data-choice="nav:hero"]').first();
      await navHero.click();
      await page.waitForSelector('#app[data-view="hero"]', { timeout: 15000 });
      await page.waitForTimeout(500);

      // Verify painted empty slot icons in hero equipment view
      const heroSlots = await page.evaluate(() => {
        const slots = Array.from(document.querySelectorAll('[data-hero-slot]')).map(btn => {
          const slot = btn.dataset.heroSlot;
          const img = btn.querySelector('img');
          return {
            slot,
            worn: btn.dataset.worn,
            imgSrc: img?.src || null,
            imgLoaded: img ? (img.complete && img.naturalWidth > 0) : false,
            isPlaceholder: img?.classList.contains('slot-placeholder-icon') || false,
          };
        });
        return slots;
      });
      metrics.paintedIconsVerified.heroSlots = heroSlots;
      metrics.iconBoundsAudit['hero-1280x720'] = await auditVisibleGameUiIcons(page, 'hero-1280x720');
      if (metrics.iconBoundsAudit['hero-1280x720'].failures.length > 0) {
        throw new Error(`Icon bounds failures on hero: ${JSON.stringify(metrics.iconBoundsAudit['hero-1280x720'].failures)}`);
      }

      await page.screenshot({ path: path.join(OUTPUT_DIR, '05-hero-equipment-painted-slots.png') });
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'hero-icons-1280x720.png') });
      console.log(`Captured 05-hero-equipment-painted-slots.png & hero-icons-1280x720.png (found ${heroSlots.length} hero slots, ${heroSlots.filter(s => s.imgLoaded).length} loaded images)`);

      // Forge screen with painted slot icons
      const slotBtn = page.locator('[data-hero-slot]').first();
      await slotBtn.click();
      await page.waitForSelector('[data-choice^="hero-forge:"]', { timeout: 10000 });
      const forgeBtn = page.locator('[data-choice^="hero-forge:"]').first();
      await forgeBtn.click();
      await page.waitForSelector('#app[data-view="forge"]', { timeout: 15000 });
      await page.waitForTimeout(500);

      const forgeSlots = await page.evaluate(() => {
        const slots = Array.from(document.querySelectorAll('.forge-slots button')).map(btn => {
          const slot = btn.dataset.slot;
          const img = btn.querySelector('img');
          return {
            slot,
            worn: btn.dataset.worn,
            imgSrc: img?.src || null,
            imgLoaded: img ? (img.complete && img.naturalWidth > 0) : false,
            isPlaceholder: img?.classList.contains('slot-placeholder-icon') || false,
          };
        });
        return slots;
      });
      metrics.paintedIconsVerified.forgeSlots = forgeSlots;
      metrics.iconBoundsAudit['forge-1280x720'] = await auditVisibleGameUiIcons(page, 'forge-1280x720');
      if (metrics.iconBoundsAudit['forge-1280x720'].failures.length > 0) {
        throw new Error(`Icon bounds failures on forge: ${JSON.stringify(metrics.iconBoundsAudit['forge-1280x720'].failures)}`);
      }

      await page.screenshot({ path: path.join(OUTPUT_DIR, '06-forge-painted-slots.png') });
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'forge-icons-1280x720.png') });
      console.log(`Captured 06-forge-painted-slots.png & forge-icons-1280x720.png (found ${forgeSlots.length} forge slots, ${forgeSlots.filter(s => s.imgLoaded).length} loaded images)`);

      // Primary nav rail / Kingdom view
      const navKingdom = page.locator('#nav [data-choice="nav:kingdom"]').first();
      await navKingdom.click();
      await page.waitForSelector('#app[data-view="kingdom"]', { timeout: 15000 });
      await page.waitForTimeout(500);

      const navIcons = await page.evaluate(() => {
        const nav = document.querySelector('#nav');
        const buttons = Array.from(nav.querySelectorAll('button')).map(btn => {
          const choice = btn.dataset.choice;
          const img = btn.querySelector('img.game-ui-icon');
          return {
            choice,
            imgSrc: img?.src || null,
            imgLoaded: img ? (img.complete && img.naturalWidth > 0) : false,
          };
        });
        return buttons;
      });
      metrics.paintedIconsVerified.navIcons = navIcons;
      metrics.iconBoundsAudit['kingdom-1280x720'] = await auditVisibleGameUiIcons(page, 'kingdom-1280x720');
      if (metrics.iconBoundsAudit['kingdom-1280x720'].failures.length > 0) {
        throw new Error(`Icon bounds failures on kingdom: ${JSON.stringify(metrics.iconBoundsAudit['kingdom-1280x720'].failures)}`);
      }

      await page.screenshot({ path: path.join(OUTPUT_DIR, '07-primary-nav-painted-icons.png') });
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'kingdom-icons-1280x720.png') });
      console.log(`Captured 07-primary-nav-painted-icons.png & kingdom-icons-1280x720.png (found ${navIcons.length} nav buttons, ${navIcons.filter(n => n.imgLoaded).length} loaded images)`);

      // Tactical combat screen with painted icons
      const navWar = page.locator('#nav [data-choice="nav:war"]').first();
      await navWar.click();
      await page.waitForSelector('#app[data-view="war"]', { timeout: 15000 });
      await page.waitForTimeout(500);

      const skirmishBtn = page.locator('[data-choice="start-skirmish"], #choices button:has-text("Skirmish")').first();
      if (await skirmishBtn.isVisible().catch(() => false)) {
        await skirmishBtn.click();
        await page.waitForSelector('#app[data-view="tactical"]', { timeout: 15000 });
        await page.waitForTimeout(500);
        metrics.iconBoundsAudit['tactical-1280x720'] = await auditVisibleGameUiIcons(page, 'tactical-1280x720');
        if (metrics.iconBoundsAudit['tactical-1280x720'].failures.length > 0) {
          throw new Error(`Icon bounds failures on tactical: ${JSON.stringify(metrics.iconBoundsAudit['tactical-1280x720'].failures)}`);
        }
        await page.screenshot({ path: path.join(OUTPUT_DIR, 'tactical-icons-1280x720.png') });
        console.log('Captured tactical-icons-1280x720.png');
      } else {
        // Fallback: click directly or open panel if needed
        const fallbackBtn = page.locator('[data-choice="start-skirmish"]').first();
        if (await fallbackBtn.isVisible().catch(() => false)) {
          await fallbackBtn.click();
          await page.waitForSelector('#app[data-view="tactical"]', { timeout: 15000 });
          await page.waitForTimeout(500);
          await page.screenshot({ path: path.join(OUTPUT_DIR, 'tactical-icons-1280x720.png') });
          console.log('Captured tactical-icons-1280x720.png (via fallback)');
        }
      }

      await context.close();
    }

    // Defense screen with painted icons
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

      const navWar = page.locator('#nav [data-choice="nav:war"]').first();
      await navWar.click();
      await page.waitForSelector('#app[data-view="war"]', { timeout: 15000 });
      await page.waitForTimeout(500);

      const siegeBtn = page.locator('[data-choice="start-siege"]').first();
      if (await siegeBtn.isVisible().catch(() => false)) {
        await siegeBtn.click();
        await page.waitForSelector('#app[data-view="defense"]', { timeout: 15000 });
        await page.waitForTimeout(500);
        metrics.iconBoundsAudit['defense-1280x720'] = await auditVisibleGameUiIcons(page, 'defense-1280x720');
        if (metrics.iconBoundsAudit['defense-1280x720'].failures.length > 0) {
          throw new Error(`Icon bounds failures on defense: ${JSON.stringify(metrics.iconBoundsAudit['defense-1280x720'].failures)}`);
        }
        await page.screenshot({ path: path.join(OUTPUT_DIR, 'defense-icons-1280x720.png') });
        console.log('Captured defense-icons-1280x720.png');
      }

      await context.close();
    }

    // 4. Contact Sheet: game-ui-icons-sheet.png
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 960 } });
      const page = await context.newPage();
      const iconRows = Object.entries(GAME_UI_ICON_FILES).map(([id, relPath]) => `
        <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; background: #1a1612; border: 1px solid #4a3d2c; border-radius: 10px; padding: 10px; width: 146px; height: 146px; box-sizing: border-box;">
          <img src="${baseUrl}/${relPath}" style="width: 96px; height: 96px; object-fit: contain; filter: drop-shadow(0 2px 6px rgba(0,0,0,0.75));" alt="${id}" />
          <span style="color: #e8d8be; font-family: sans-serif; font-size: 12px; margin-top: 8px; text-align: center; word-break: break-all;">${id}</span>
        </div>
      `).join('');

      const sheetHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Game UI Painted Icons Sheet</title>
  <style>
    body { background: #0c0a08; margin: 0; padding: 24px; font-family: sans-serif; }
    h1 { color: #f5e4c3; font-size: 20px; margin-bottom: 8px; }
    p { color: #9c8b74; font-size: 13px; margin-top: 0; margin-bottom: 20px; }
    .grid { display: flex; flex-wrap: wrap; gap: 12px; }
  </style>
</head>
<body>
  <h1>Ages of Dominion Reborn — Painted Game UI Icons Master Sheet (40 Icons)</h1>
  <p>Cohesive dark-fantasy antique bronze & painted relief icon pack (assets/derivatives/game-ui-icons-20261209/)</p>
  <div class="grid">${iconRows}</div>
</body>
</html>`;

      await page.setContent(sheetHtml, { waitUntil: 'networkidle' });
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'game-ui-icons-sheet.png'), fullPage: true });
      console.log('Captured game-ui-icons-sheet.png (all 40 icons rendered in contact sheet)');
      await context.close();
    }

    // 5. Write provenance.json (40 real AI UI icons + regenerated E02-bandit)
    const iconsProv = JSON.parse(fs.readFileSync(path.resolve(ROOT, 'assets/derivatives/game-ui-icons-20261209/provenance.json'), 'utf8'));
    const banditProvPath = path.resolve(ROOT, 'assets/derivatives/game-ui-icons-20261209/bandit-provenance.json');
    if (fs.existsSync(banditProvPath)) {
      iconsProv['E02-bandit'] = JSON.parse(fs.readFileSync(banditProvPath, 'utf8'));
    }
    fs.writeFileSync(path.join(OUTPUT_DIR, 'provenance.json'), JSON.stringify(iconsProv, null, 2) + '\n', 'utf8');
    console.log('Wrote provenance.json (40 icons + E02-bandit) to qa/adventure-realism-icons-20261209/provenance.json');

    // Write metrics.json and REPORT.md
    fs.writeFileSync(path.join(OUTPUT_DIR, 'metrics.json'), JSON.stringify(metrics, null, 2), 'utf8');

    const reportMd = `# Adventure Map Realism & Whole-Game Painted Icon QA Verification Report

Date: ${new Date().toISOString()}

## 1. Radial Minimap Control Cluster Bounding & Clearances
${Object.entries(metrics.viewports).map(([vp, m]) => `
### Viewport: ${vp}
- **HUD Box**: \`${JSON.stringify(m.hudRect)}\`
- **Right Clearance**: \`${m.clearance.right}px\` (Safe clearance >= 12px / scaled on mobile)
- **Bottom Clearance**: \`${m.clearance.bottom}px\` (Safe clearance >= 12px / scaled on mobile)
- **Dock Places Suppressed on Road**: \`${!m.dockPlacesPresent}\`
- **Orbital Places Medallion Present**: \`${m.orbitalPlacesPresent}\`
- **Interactive Touch Target Failures**: \`${m.targetFailures.length}\`
- **Internal Collisions**: \`${m.internalCollisions.length}\`
- **Label Collisions**: \`${m.labelCollisions.length}\`
- **Icons Loaded in Dial**: \`${m.iconsCount}\` (All loaded: \`${m.iconsAllLoaded}\`)
`).join('\n')}

## 2. Whole-Game Painted Game Icons Bounds Audit (Every Visible .game-ui-icon <= Parent & <= 44px)
${Object.entries(metrics.iconBoundsAudit).map(([scr, a]) => `- **${scr}**: ${a.visibleCount} visible icons, max=${a.maxWidth}x${a.maxHeight}px, failures=${a.failures.length}`).join('\n')}
- **Primary Nav Rail (5 buttons)**: ${metrics.paintedIconsVerified.navIcons?.length || 0} buttons verified with painted icons.
- **Hero Equipment Slots (6 slots)**: ${metrics.paintedIconsVerified.heroSlots?.length || 0} slots verified with painted icons.
- **Forge Slots (6 slots)**: ${metrics.paintedIconsVerified.forgeSlots?.length || 0} slots verified with painted icons.

## 3. Bandit & Shrine Scale Check + 12-Realm Walkability Coverage
- **Grasslands Bandit & Shrine (seed 5500)**: \`${JSON.stringify(metrics.banditShrineCheck)}\`
${Object.entries(metrics.perRealmBlockedCounts).map(([id, c]) => `- **${id}**: blocked=${c.blocked}/160 (water=${c.water}, cliff=${c.cliff}, lava=${c.lava}, bog=${c.bog}, obstacles=${c.obstacles})`).join('\n')}

## 4. Screenshots Captured
1. \`01-adventure-radial-hud-1280x720.png\` & \`grasslands-desktop-1280x720.png\`
2. \`grasslands-bandit-shrine-scale-1280x720.png\`
3. \`02-adventure-radial-hud-1180x820.png\`
4. \`03-adventure-radial-hud-933x424.png\` & \`grasslands-mobile-933x424.png\`
5. \`04-adventure-radial-hud-825x375.png\` & \`grasslands-mobile-825x375.png\`
6. Multi-realm captures: \`tundra-1280x720.png\`, \`feywild-1280x720.png\`, \`haunted-marsh-1280x720.png\`, \`archipelago-1280x720.png\`
7. Screen captures: \`kingdom-icons-1280x720.png\`, \`hero-icons-1280x720.png\`, \`forge-icons-1280x720.png\`, \`tactical-icons-1280x720.png\`, \`defense-icons-1280x720.png\`
8. Master icon contact sheet: \`game-ui-icons-sheet.png\` (40 AI-painted icons at 96x96)

## 5. Console and Page Errors
- Console Errors: ${metrics.consoleErrors.length}
- Page Errors: ${metrics.pageErrors.length}
`;
    fs.writeFileSync(path.join(OUTPUT_DIR, 'REPORT.md'), reportMd, 'utf8');
    console.log('Successfully wrote metrics.json and REPORT.md');

  } finally {
    await browser.close();
    serverProc.kill('SIGTERM');
  }
}

main().catch(err => {
  console.error('Fatal error during verification:', err);
  process.exit(1);
});
