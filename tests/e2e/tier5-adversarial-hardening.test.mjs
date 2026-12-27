import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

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

import contract from '../../src/data/implementation-contract.json' with { type: 'json' };
import data from '../../src/data/reference-data.json' with { type: 'json' };
import adventureWorlds from '../../src/data/adventure-worlds.json' with { type: 'json' };
import { newCampaign, command, manaMax, validate } from '../../src/core/campaign.js';
import { activeStackId } from '../../src/core/battle.js';
import { adventureGeometryForWorld, adventureMap, routeCost, routeTo } from '../../src/core/navigation.js';
import { SAVE_KEY, VIEW_KEY, checksum, decode, encode } from '../../src/core/save.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME_PATH = findChromeExecutable();

let serverProc = null;
let baseUrl = '';
let browser = null;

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

async function ensureHarness() {
  if (!serverProc) {
    const port = await getFreePort();
    serverProc = spawn(process.execPath, ['scripts/serve.mjs', '--port', String(port)], {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    await new Promise((resolve, reject) => {
      let stdout = '';
      let stderr = '';
      const timer = setTimeout(() => reject(new Error(`serve.mjs startup timeout (${stderr})`)), 10000);
      serverProc.stdout.on('data', chunk => {
        stdout += String(chunk);
        if (stdout.includes(`http://127.0.0.1:${port}`)) {
          clearTimeout(timer);
          resolve();
        }
      });
      serverProc.stderr.on('data', chunk => {
        stderr += String(chunk);
      });
      serverProc.once('exit', code => {
        clearTimeout(timer);
        reject(new Error(`serve.mjs exited early (${code}): ${stderr}`));
      });
    });
    baseUrl = `http://127.0.0.1:${port}`;
  }
  if (!browser) {
    const chromium = await loadPlaywrightChromium();
    browser = await chromium.launch({ headless: true, ...(CHROME_PATH ? { executablePath: CHROME_PATH } : {}) });
  }
}

after(async () => {
  try {
    if (browser) {
      await browser.close();
      browser = null;
    }
  } finally {
    if (serverProc && serverProc.exitCode === null) {
      serverProc.kill();
      await new Promise(resolve => {
        const timer = setTimeout(() => {
          try { serverProc.kill('SIGKILL'); } catch { /* ignore */ }
          resolve();
        }, 3000);
        serverProc.once('exit', () => {
          clearTimeout(timer);
          resolve();
        });
      });
      serverProc = null;
    }
  }
});

async function withSeededPage({ viewport = { width: 1376, height: 768 }, rawSave = null, view = 'adventure', urlPath = '/' }, fn) {
  await ensureHarness();
  const context = await browser.newContext({ viewport });
  const consoleErrors = [];
  const pageErrors = [];
  if (rawSave != null) {
    await context.addInitScript(({ key, viewKey, saveText, initialView }) => {
      if (!window.sessionStorage.getItem('__tier5_seeded')) {
        window.sessionStorage.setItem('__tier5_seeded', '1');
        window.localStorage.setItem(key, saveText);
        if (initialView) window.localStorage.setItem(viewKey, initialView);
      }
    }, { key: SAVE_KEY, viewKey: VIEW_KEY, saveText: rawSave, initialView: view });
  }
  const page = await context.newPage();
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', err => {
    pageErrors.push(err?.message || String(err));
  });
  try {
    await page.goto(`${baseUrl}${urlPath}`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => Boolean(window.rebornSnapshot?.()), undefined, { timeout: 10000 });
    const resumedAway = await page.evaluate(expectedView => {
      const app = document.querySelector('#app');
      const report = document.querySelector('#gate-report');
      const cont = document.querySelector('[data-choice="continue"]');
      return expectedView && expectedView !== 'home'
        && app?.dataset?.view === 'home'
        && Boolean(report && !report.hidden)
        && Boolean(cont);
    }, view);
    if (resumedAway) {
      await page.click('[data-choice="continue"]');
    }
    await fn(page, { consoleErrors, pageErrors });
    assert.deepEqual(consoleErrors, [], `Expected zero console errors, saw: ${consoleErrors.join(' | ')}`);
    assert.deepEqual(pageErrors, [], `Expected zero page errors, saw: ${pageErrors.join(' | ')}`);
  } finally {
    await context.close();
  }
}

function buildAdventureState(age = 0, worldId = 'grasslands') {
  let state = newCampaign(contract, data, Date.now(), 5501 + age, worldId);
  state = command(state, { id: 't5-class', type: 'SET_CLASS', payload: { class: 'mage' } }, state.clock, data);
  state.age = age;
  return command(state, { id: 't5-enter', type: 'ENTER_ADVENTURE', payload: {} }, state.clock, data);
}

function buildMidEncounterV4State({
  age = 5,
  worldId = 'grasslands',
  seed = 9107,
  eightVsEight = true,
  clusterFireball = true,
  woundedAllyForFirstAid = true,
  startBattle = true,
} = {}) {
  let state = newCampaign(contract, data, Date.now(), seed, worldId);
  state = command(state, { id: 't5-class', type: 'SET_CLASS', payload: { class: 'mage' } }, state.clock, data);
  state.age = age;
  state.day = 3;
  state.resources = { food: 1200, wood: 1400, stone: 1300, gold: 7777 };

  const emptyPlot = state.plots.find(p => p.type === null && p.id !== 'townhall');
  emptyPlot.type = 'barracks';
  emptyPlot.level = 6; // armyCapacity = 2 + 6 = 8

  state.hero.level = 13;
  state.hero.xp = 12340;
  state.hero.points = 0;
  state.hero.growth = { atk: 2, def: 2, pow: 5, kno: 3 };
  state.hero.bonus = { atk: 2, def: 2, pow: 5, kno: 3 };
  state.hero.skills.wisdom = 2;
  state.hero.skills.logistics = 1;
  state.hero.skills.firstaid = 2;
  state.hero.mana = manaMax(state, data);

  const alliedTemplates = [
    { kind: 'role', type: 'melee', count: 14 },
    { kind: 'role', type: 'ranged', count: 12 },
    { kind: 'role', type: 'heavy', count: 10 },
    { kind: 'creature', type: 'wolf', count: 12 },
    { kind: 'creature', type: 'bandit', count: 10 },
    { kind: 'creature', type: 'bear', count: 8 },
    { kind: 'creature', type: 'harpy', count: 6 },
    { kind: 'creature', type: 'griffin', count: 4 },
  ];
  state.army = (eightVsEight ? alliedTemplates : alliedTemplates.slice(0, 3)).map((tpl, idx) => ({
    id: `t5-army-${idx}`,
    kind: tpl.kind,
    type: tpl.type,
    age,
    count: tpl.count,
    rank: 0,
    xp: 0,
  }));

  state = command(state, { id: 't5-enter', type: 'ENTER_ADVENTURE', payload: {} }, state.clock, data);

  const world = adventureWorlds.find(w => w.id === worldId);
  const geo = adventureGeometryForWorld(contract.geometry.adventure, world, state.seed);
  const map = adventureMap(geo);
  const start = [state.adventure.x, state.adventure.y];
  const guardRoutes = Object.entries(geo.anchors)
    .filter(([id]) => id.startsWith('guard-'))
    .map(([id, pos]) => {
      const target = pos.map(Math.floor);
      const route = routeTo(map, start, target);
      if (!route?.cells?.length) return null;
      const firstGuardIdx = route.cells.findIndex(c => map.guards.has(`${c[0]},${c[1]}`));
      const prefix = firstGuardIdx >= 0 ? route.cells.slice(0, firstGuardIdx + 1) : route.cells;
      const rc = routeCost(map, start, prefix);
      return { id, path: prefix, cost: rc.cost };
    })
    .filter(Boolean)
    .sort((a, b) => a.cost - b.cost);

  assert.ok(guardRoutes.length > 0, `Expected at least one reachable guard in ${worldId}`);
  const chosenGuard = guardRoutes[0];
  state.adventure.moves = Math.max(state.adventure.moves, chosenGuard.cost + 2);
  state = command(state, { id: 't5-move', type: 'MOVE', payload: { path: chosenGuard.path } }, state.clock, data);
  assert.ok(state.adventure.pendingEncounter, 'Hero arrived at unresolved guard encounter');

  if (!startBattle) {
    validate(state, data);
    return state;
  }

  state = command(state, { id: 't5-begin', type: 'BEGIN_ENCOUNTER', payload: {} }, state.clock, data);
  if (state.battle?.status === 'PENDING' && state.battle.deployment) {
    state = command(state, { id: 't5-autodeploy', type: 'AUTO_DEPLOY_BATTLE', payload: {} }, state.clock, data);
    state = command(state, { id: 't5-start-deployed', type: 'START_DEPLOYED_BATTLE', payload: {} }, state.clock, data);
  }
  const b = state.battle;
  assert.equal(b.arena.cols, 18);
  assert.equal(b.arena.rows, 12);

  if (eightVsEight && clusterFireball) {
    const blocked = new Set();
    const bridgeCells = new Set();
    for (const br of b.arena.bridges ?? []) for (const [x, y] of br.cells ?? []) bridgeCells.add(`${x},${y}`);
    for (const [x, y] of b.arena.blocked ?? []) if (!bridgeCells.has(`${x},${y}`)) blocked.add(`${x},${y}`);
    for (const obs of b.arena.obstacles ?? []) {
      const [ox, oy] = Array.isArray(obs) ? obs : obs.coord;
      blocked.add(`${ox},${oy}`);
    }
    const occupied = new Set(b.stacks.filter(s => s.side === 'p').map(s => `${s.x},${s.y}`));
    const isFree = (x, y) => x >= 8 && x < 18 && y >= 0 && y < 12 && !blocked.has(`${x},${y}`) && !occupied.has(`${x},${y}`);

    // Find a 3x3 cluster with center + 3 neighbors open, plus 4 outer open cells (chebyshev > 1 from center)
    let center = null;
    let clusterCells = [];
    for (let cx = 12; cx <= 15 && !center; cx++) {
      for (let cy = 3; cy <= 8 && !center; cy++) {
        if (!isFree(cx, cy)) continue;
        const adj = [
          [cx, cy],
          [cx + 1, cy],
          [cx, cy + 1],
          [cx - 1, cy],
        ].filter(([x, y]) => isFree(x, y));
        if (adj.length === 4) {
          center = [cx, cy];
          clusterCells = adj;
        }
      }
    }
    assert.ok(center, 'Found open 3x3 Fireball cluster region on 18x12 arena');
    const clusterSet = new Set(clusterCells.map(([x, y]) => `${x},${y}`));
    const outerCells = [];
    for (let x = 16; x >= 11 && outerCells.length < 4; x--) {
      for (let y = 1; y <= 10 && outerCells.length < 4; y++) {
        const cheb = Math.max(Math.abs(x - center[0]), Math.abs(y - center[1]));
        if (cheb >= 2 && isFree(x, y) && !clusterSet.has(`${x},${y}`)) {
          outerCells.push([x, y]);
          clusterSet.add(`${x},${y}`);
        }
      }
    }
    assert.equal(outerCells.length, 4, 'Found 4 outer enemy cells outside 3x3 AoE');

    const enemyCells = [...clusterCells, ...outerCells];
    const baseEnemy = b.stacks.find(s => s.side === 'e');
    const mkEnemy = (idx, [x, y]) => ({
      ...structuredClone(baseEnemy),
      id: `e${idx}`,
      side: 'e',
      x,
      y,
      kind: 'creature',
      type: 'wolf',
      age: 0,
      count: 1,
      maxCount: 1,
      initialCount: 1,
      uhp: 20,
      top: 20,
      atk: 2,
      def: 1,
      dmin: 1,
      dmax: 2,
      spd: idx >= 4 ? 1 : 4,
      shots: 0,
      rng: 0,
      fly: 0,
      dead: false,
      acted: false,
      waited: false,
      retaliated: false,
      defending: false,
      moraleChecked: false,
      moraleBonusGranted: false,
      bonusPending: false,
    });
    const allies = b.stacks.filter(s => s.side === 'p').map(s => ({ ...s, acted: false, waited: false, dead: false }));
    if (woundedAllyForFirstAid && allies[1]) {
      allies[1].count = 6;
      allies[1].maxCount = 12;
      allies[1].initialCount = 12;
      allies[1].top = allies[1].uhp;
    }
    const enemies = enemyCells.map((coord, idx) => mkEnemy(idx, coord));
    b.stacks = [...allies, ...enemies];
    b.status = 'ACTIVE';
    b.castThisRound = false;
    b.mana = 100;
    b.pendingSettlement = false;
    b.outcome = null;
    b.currentBonusId = null;
    b.bonusRound = null;
    // Place allied stack p0 at front of queue so player immediately acts with Fireball
    b.queue = [...allies.map(s => s.id), ...enemies.map(s => s.id)];
  }

  validate(state, data);
  return state;
}

function makeLegacyV3SaveText(v4State) {
  const payloadObj = JSON.parse(JSON.parse(encode(v4State, data)).payload);
  payloadObj.adventure.geometryVersion = 3;
  if (payloadObj.adventureRegions?.[payloadObj.adventureWorldId]) {
    payloadObj.adventureRegions[payloadObj.adventureWorldId].geometryVersion = 3;
  }
  const payload = JSON.stringify(payloadObj);
  return JSON.stringify({ schema: 1, payload, checksum: checksum(payload) });
}

test('Tier5-1: Rapid wheel zoom & drag pan clamp inside [1.0, 3.0] with zero edge gutters or errors', async () => {
  const state = buildAdventureState(2, 'grasslands');
  const rawSave = encode(state, data);

  await withSeededPage({ viewport: { width: 1376, height: 768 }, rawSave, view: 'adventure' }, async page => {
    await page.waitForSelector('#app[data-view="adventure"]');
    await page.waitForSelector('.adventure-camera-controls');

    const safePt = await page.evaluate(() => {
      const stage = document.querySelector('#stage').getBoundingClientRect();
      const candidates = [
        [stage.left + stage.width * 0.5, stage.top + stage.height * 0.5],
        [stage.left + stage.width * 0.55, stage.top + stage.height * 0.45],
        [stage.left + stage.width * 0.45, stage.top + stage.height * 0.55],
      ];
      for (const [x, y] of candidates) {
        const el = document.elementFromPoint(x, y);
        if (el && !el.closest('#panel, .adventure-edge-card, .adventure-hero-panel, .adventure-quick-access, .adventure-camera-controls, #adventure-minimap, #dock')) {
          return { x, y };
        }
      }
      return { x: stage.left + stage.width * 0.5, y: stage.top + stage.height * 0.5 };
    });

    const readMetrics = () => page.evaluate(() => {
      const stage = document.querySelector('#stage').getBoundingClientRect();
      const frame = document.querySelector('#frame');
      const frameRect = frame.getBoundingClientRect();
      const w0 = parseFloat(frame.style.width) || 1376;
      const h0 = parseFloat(frame.style.height) || 768;
      const baseScale = Math.max(stage.width / w0, stage.height / h0);
      const m = new DOMMatrix(getComputedStyle(frame).transform);
      const scale = m.a || baseScale;
      const zoom = scale / baseScale;
      const viewW = stage.width / scale;
      const viewH = stage.height / scale;
      const centerX = (-m.e / scale) + viewW / 2;
      const centerY = (-m.f / scale) + viewH / 2;
      return {
        stage: { left: stage.left, top: stage.top, right: stage.right, bottom: stage.bottom, width: stage.width, height: stage.height },
        frame: { left: frameRect.left, top: frameRect.top, right: frameRect.right, bottom: frameRect.bottom },
        w0,
        h0,
        zoom,
        viewW,
        viewH,
        centerX,
        centerY,
      };
    });

    const waitFrames = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));

    const assertClamped = (m, label) => {
      assert.ok(m.zoom >= 1.0 - 1e-3 && m.zoom <= 3.0 + 1e-3, `${label}: zoom ${m.zoom} out of [1.0, 3.0]`);
      assert.ok(m.frame.left <= m.stage.left + 0.5, `${label}: left gutter detected (${m.frame.left} > ${m.stage.left})`);
      assert.ok(m.frame.top <= m.stage.top + 0.5, `${label}: top gutter detected (${m.frame.top} > ${m.stage.top})`);
      assert.ok(m.frame.right >= m.stage.right - 0.5, `${label}: right gutter detected (${m.frame.right} < ${m.stage.right})`);
      assert.ok(m.frame.bottom >= m.stage.bottom - 0.5, `${label}: bottom gutter detected (${m.frame.bottom} < ${m.stage.bottom})`);
      assert.ok(m.centerX >= m.viewW / 2 - 0.5 && m.centerX <= m.w0 - m.viewW / 2 + 0.5, `${label}: centerX ${m.centerX} clamped`);
      assert.ok(m.centerY >= m.viewH / 2 - 0.5 && m.centerY <= m.h0 - m.viewH / 2 + 0.5, `${label}: centerY ${m.centerY} clamped`);
    };

    await page.mouse.move(safePt.x, safePt.y);
    for (let i = 0; i < 20; i++) {
      await page.mouse.wheel(0, -320);
    }
    await waitFrames();
    const zoomedIn = await readMetrics();
    assertClamped(zoomedIn, 'after rapid zoom-in burst');
    assert.ok(zoomedIn.zoom >= 2.95, `Expected zoom clamped near 3.0, got ${zoomedIn.zoom}`);
    const inDisabled = await page.locator('[data-choice="camera-in"]').isDisabled();
    assert.equal(inDisabled, true, 'Zoom-in button should disable at upper clamp 3.0');

    // Violent drag pans in 4 corner extremes
    const panDeltas = [
      [1100, 800],
      [-2200, -1600],
      [2200, -1600],
      [-2200, 1600],
    ];
    for (const [dx, dy] of panDeltas) {
      const startX = safePt.x;
      const startY = safePt.y;
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      await page.mouse.move(startX + dx * 0.25, startY + dy * 0.25, { steps: 3 });
      await page.mouse.move(startX + dx * 0.6, startY + dy * 0.6, { steps: 3 });
      await page.mouse.move(startX + dx, startY + dy, { steps: 3 });
      await page.mouse.up();
      await waitFrames();
      assertClamped(await readMetrics(), `after pan (${dx},${dy})`);
    }

    // Rapid zoom-out burst back past lower bound
    await page.mouse.move(safePt.x, safePt.y);
    for (let i = 0; i < 25; i++) {
      await page.mouse.wheel(0, 360);
    }
    await waitFrames();
    const zoomedOut = await readMetrics();
    assertClamped(zoomedOut, 'after rapid zoom-out burst');
    assert.ok(zoomedOut.zoom <= 1.001, `Expected zoom clamped at 1.0, got ${zoomedOut.zoom}`);
    const outDisabled = await page.locator('[data-choice="camera-out"]').isDisabled();
    assert.equal(outDisabled, true, 'Zoom-out button should disable at lower clamp 1.0');
  });
});

test('Tier5-2: 8v8 Fireball 3x3 AoE multi-kill cleans turn queue without phantoms and settles with First Aid badges', async () => {
  const state = buildMidEncounterV4State({ age: 5, eightVsEight: true, clusterFireball: true, woundedAllyForFirstAid: true });
  const rawSave = encode(state, data);

  await withSeededPage({ viewport: { width: 1376, height: 768 }, rawSave, view: 'tactical' }, async page => {
    await page.waitForSelector('#app[data-view="tactical"]');
    await page.waitForSelector('.initiative-token');

    const initialTokens = await page.locator('.initiative-token').count();
    assert.equal(initialTokens, 16, 'All 16 stacks (8v8) appear in active turn queue initially');

    // Open Grimoire and select Fireball
    await page.click('[data-choice="intent:spell"]');
    await page.waitForSelector('#tactical-grimoire[open]');
    await page.click('#grimoire-spells button.grimoire-spell[data-spell-id="fireball"]');
    await page.waitForFunction(() => !document.querySelector('#tactical-grimoire')?.open);

    // Move pointer over clustered target e0 and verify 3x3 AoE reticle
    await page.waitForSelector('[data-target="e0"][data-kind="spell"]', { state: 'attached' });
    const targetBox = await page.evaluate(() => {
      const el = document.querySelector('[data-target="e0"][data-kind="spell"]');
      return el ? el.getBoundingClientRect().toJSON() : null;
    });
    assert.ok(targetBox && targetBox.width > 0 && targetBox.height > 0, 'Spell target pad for e0 rendered');
    const tx = targetBox.x + targetBox.width / 2;
    const ty = targetBox.y + targetBox.height / 2;
    await page.mouse.move(tx, ty);

    const aoeCount = await page.locator('#tactical-fireball-aoe polygon[data-aoe-cell]').count();
    assert.equal(aoeCount, 9, '3x3 Fireball AoE reticle highlights all 9 cells around interior target e0');

    // Click to cast Fireball at e0, killing e0..e3 simultaneously
    await page.mouse.click(tx, ty);
    await page.waitForFunction(() => {
      const snap = window.rebornSnapshot?.();
      return snap?.battle?.castThisRound === true;
    });

    const postCast = await page.evaluate(() => {
      const snap = window.rebornSnapshot();
      const tokens = document.querySelectorAll('.initiative-token');
      const livingEnemies = snap.battle.stacks.filter(s => s.side === 'e' && !s.dead);
      const deadEnemies = snap.battle.stacks.filter(s => s.side === 'e' && s.dead);
      const activeId = snap.battle.queue.find(id => {
        const st = snap.battle.stacks.find(item => item.id === id);
        return st && !st.dead && st.count > 0 && !st.acted;
      });
      return {
        status: snap.battle.status,
        tokenCount: tokens.length,
        livingEnemyIds: livingEnemies.map(s => s.id),
        deadEnemyIds: deadEnemies.map(s => s.id),
        activeId,
        enemyTargetsLeft: document.querySelectorAll('#world [data-target^="e"]').length,
      };
    });

    assert.equal(postCast.status, 'ACTIVE', 'Battle stays active with outer enemy stacks alive');
    assert.deepEqual(postCast.deadEnemyIds.sort(), ['e0', 'e1', 'e2', 'e3'], 'Clustered 3x3 enemies killed simultaneously');
    assert.deepEqual(postCast.livingEnemyIds.sort(), ['e4', 'e5', 'e6', 'e7'], 'Outer enemies outside 3x3 radius survive');
    assert.equal(postCast.tokenCount, 12, 'Initiative queue cleanly drops all 4 dead stacks (16 -> 12)');
    assert.ok(!postCast.deadEnemyIds.includes(postCast.activeId), 'Active turn stack is alive (no phantom action)');

    // Finish battle via Tactical inspector -> Auto-combat and inspect First Aid 8-battalion settlement
    await page.click('[data-choice="inspect:tactical"]');
    await page.waitForSelector('[data-choice="tactical-more:auto"]');
    await page.click('[data-choice="tactical-more:auto"]');
    await page.waitForSelector('#scene-ui.combat-result.tactical-result');

    const settlement = await page.evaluate(() => {
      const forces = document.querySelector('#scene-ui.combat-result .result-forces');
      const cards = document.querySelectorAll('#scene-ui.combat-result .result-force-card');
      const faSummary = document.querySelector('#scene-ui.combat-result .result-first-aid-summary')?.textContent || '';
      const faBadges = [...document.querySelectorAll('#scene-ui.combat-result .result-first-aid')].map(el => el.textContent);
      return {
        battalionCount: forces?.dataset?.battalionCount,
        cardCount: cards.length,
        faSummary,
        faBadges,
      };
    });

    assert.equal(settlement.battalionCount, '8', '8-battalion settlement attribute set');
    assert.equal(settlement.cardCount, 8, 'All 8 battalion cards rendered in settlement');
    assert.match(settlement.faSummary, /First Aid II: \+\d+ recovered/, 'First Aid II recovery summary rendered');
    assert.ok(settlement.faBadges.length >= 1, 'At least one injured stack displays First Aid recovery badge');

    await page.click('[data-choice="result:tactical"]');
    await page.waitForSelector('#app[data-view="adventure"]');
    const afterSettle = await page.evaluate(() => window.rebornSnapshot());
    assert.equal(afterSettle.battle, null, 'Battle settled cleanly back to Adventure');
  });
});

test('Tier5-3: v3 -> v4 save migration mid-encounter preserves 18x12 BattlefieldArena & campaign state across reload', async () => {
  // Part A: Mid-encounter already inside 18x12 battle with v3 adventure geometry
  const v4BattleState = buildMidEncounterV4State({ age: 4, eightVsEight: true, clusterFireball: true, startBattle: true });
  const v3BattleSave = makeLegacyV3SaveText(v4BattleState);

  const migratedInNode = decode(v3BattleSave, data);
  assert.equal(migratedInNode.adventure.geometryVersion, 4);
  assert.equal(migratedInNode.battle.arena.cols, 18);
  assert.equal(migratedInNode.battle.arena.rows, 12);

  await withSeededPage({ viewport: { width: 1376, height: 768 }, rawSave: v3BattleSave, view: 'tactical' }, async page => {
    await page.waitForSelector('#app[data-view="tactical"]');
    const firstLoad = await page.evaluate(() => {
      const snap = window.rebornSnapshot();
      return {
        geometryVersion: snap.adventure?.geometryVersion,
        regionGeometryVersion: snap.adventureRegions?.[snap.adventureWorldId]?.geometryVersion,
        gold: snap.resources?.gold,
        xp: snap.hero?.xp,
        armyCount: snap.army?.length,
        cols: snap.battle?.arena?.cols,
        rows: snap.battle?.arena?.rows,
        gridCells: document.querySelectorAll('#world polygon[data-cell]').length,
        hasCornerCell: Boolean(document.querySelector('#world polygon[data-cell="17,11"]')),
      };
    });

    assert.equal(firstLoad.geometryVersion, 4);
    assert.equal(firstLoad.regionGeometryVersion, 4);
    assert.equal(firstLoad.gold, 7777);
    assert.equal(firstLoad.xp, 12340);
    assert.equal(firstLoad.armyCount, 8);
    assert.equal(firstLoad.cols, 18);
    assert.equal(firstLoad.rows, 12);
    assert.equal(firstLoad.gridCells, 216, '18x12 tactical arena grid rendered (216 cells)');
    assert.equal(firstLoad.hasCornerCell, true);

    // Reload from IndexedDB (sessionStorage guard prevents re-seeding localStorage)
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('#app[data-view="tactical"]');
    const secondLoad = await page.evaluate(() => {
      const snap = window.rebornSnapshot();
      return {
        geometryVersion: snap.adventure?.geometryVersion,
        gold: snap.resources?.gold,
        xp: snap.hero?.xp,
        cols: snap.battle?.arena?.cols,
        rows: snap.battle?.arena?.rows,
      };
    });
    assert.deepEqual(secondLoad, { geometryVersion: 4, gold: 7777, xp: 12340, cols: 18, rows: 12 });
  });

  // Part B: Mid-encounter on Adventure map (UNRESOLVED pendingEncounter, battle: null) -> click Fight -> 18x12
  const v4AdventurePending = buildMidEncounterV4State({ age: 3, eightVsEight: true, startBattle: false });
  const v3AdventureSave = makeLegacyV3SaveText(v4AdventurePending);

  await withSeededPage({ viewport: { width: 1376, height: 768 }, rawSave: v3AdventureSave, view: 'adventure' }, async page => {
    await page.waitForSelector('#app[data-view="adventure"]');
    const fightBtn = page.locator('[data-choice="edge-begin-encounter"], [data-choice="begin-encounter"]').first();
    await fightBtn.waitFor({ state: 'visible', timeout: 5000 });
    await fightBtn.click();
    await page.waitForSelector('#app[data-view="tactical"]');
    const entered = await page.evaluate(() => {
      const snap = window.rebornSnapshot();
      return {
        geometryVersion: snap.adventure?.geometryVersion,
        cols: snap.battle?.arena?.cols,
        rows: snap.battle?.arena?.rows,
        cells: document.querySelectorAll('#world polygon[data-cell]').length,
      };
    });
    assert.equal(entered.geometryVersion, 4);
    assert.equal(entered.cols, 18);
    assert.equal(entered.rows, 12);
    assert.equal(entered.cells, 216);
  });
});

test('Tier5-4: Multi-age 0..7 sync, tactical HUD <10% height, #resources collapsed, Grimoire UX, and 8-battalion settlement overlap-free across viewports', async () => {
  // Check age labels & troop progression sync across all 8 ages (0..7)
  const expectedAgeNames = data.AGES.map(a => a.n);
  for (let age = 0; age <= 7; age++) {
    const state = buildMidEncounterV4State({ age, eightVsEight: true, clusterFireball: true });
    const rawSave = encode(state, data);
    await withSeededPage({ viewport: { width: 1280, height: 720 }, rawSave, view: 'tactical' }, async page => {
      await page.waitForSelector('#app[data-view="tactical"]');
      const syncCheck = await page.evaluate(() => {
        const badgeText = document.querySelector('.tactical-round-badge')?.textContent || '';
        const resDisplay = getComputedStyle(document.querySelector('#resources')).display;
        const resBox = document.querySelector('#resources').getBoundingClientRect();
        const sceneUi = document.querySelector('#scene-ui.game-status.battle')?.getBoundingClientRect();
        const dock = document.querySelector('#dock')?.getBoundingClientRect();
        return { badgeText, resDisplay, resHeight: resBox.height, sceneUiH: sceneUi?.height || 0, dockH: dock?.height || 0 };
      });
      assert.ok(syncCheck.badgeText.includes(expectedAgeNames[age]), `Age ${age} round badge includes "${expectedAgeNames[age]}"`);
      assert.equal(syncCheck.resDisplay, 'none', `#resources hidden at age ${age}`);
      assert.equal(syncCheck.resHeight, 0, `#resources height 0 at age ${age}`);
      assert.ok(syncCheck.sceneUiH < 720 * 0.10, `Age ${age} 1280x720 #scene-ui HUD height ${syncCheck.sceneUiH}px >= 10%`);
      assert.ok(syncCheck.dockH < 720 * 0.10, `Age ${age} 1280x720 #dock HUD height ${syncCheck.dockH}px >= 10%`);
    });
  }

  // Full responsive + Grimoire light-dismiss/drag + 8-battalion settlement checks across 1376x768, 1280x720, 826x375
  for (const viewport of [{ width: 1376, height: 768 }, { width: 1280, height: 720 }, { width: 826, height: 375 }]) {
    const state = buildMidEncounterV4State({ age: 7, eightVsEight: true, clusterFireball: true, woundedAllyForFirstAid: true });
    const rawSave = encode(state, data);

    await withSeededPage({ viewport, rawSave, view: 'tactical' }, async page => {
      await page.waitForSelector('#app[data-view="tactical"]');

      const hud = await page.evaluate(() => {
        const res = document.querySelector('#resources');
        const resStyle = getComputedStyle(res);
        const resRect = res.getBoundingClientRect();
        const statusRect = document.querySelector('#scene-ui.game-status.battle').getBoundingClientRect();
        const dockRect = document.querySelector('#dock').getBoundingClientRect();
        return {
          resDisplay: resStyle.display,
          resHeight: resRect.height,
          statusHeight: statusRect.height,
          dockHeight: dockRect.height,
          statusRect: { left: statusRect.left, right: statusRect.right, top: statusRect.top, bottom: statusRect.bottom },
          dockRect: { left: dockRect.left, right: dockRect.right, top: dockRect.top, bottom: dockRect.bottom },
        };
      });
      assert.equal(hud.resDisplay, 'none');
      assert.equal(hud.resHeight, 0);
      if (viewport.height >= 720) {
        assert.ok(hud.statusHeight < viewport.height * 0.10, `${viewport.width}x${viewport.height} status HUD ${hud.statusHeight}px < 10% (${viewport.height * 0.10})`);
        assert.ok(hud.dockHeight < viewport.height * 0.10, `${viewport.width}x${viewport.height} dock HUD ${hud.dockHeight}px < 10% (${viewport.height * 0.10})`);
      }
      const hudOverlap = hud.statusRect.right > hud.dockRect.left + 1 && hud.dockRect.right > hud.statusRect.left + 1
        && hud.statusRect.bottom > hud.dockRect.top + 1 && hud.dockRect.bottom > hud.statusRect.top + 1;
      assert.equal(hudOverlap, false, `${viewport.width}x${viewport.height} status HUD and dock must not overlap`);

      // Grimoire: Escape light-dismiss
      await page.click('[data-choice="intent:spell"]');
      await page.waitForSelector('#tactical-grimoire[open]');
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('#tactical-grimoire')?.open);

      // Grimoire: outside backdrop click light-dismiss
      await page.click('[data-choice="intent:spell"]');
      await page.waitForSelector('#tactical-grimoire[open]');
      await page.mouse.click(4, 4);
      await page.waitForFunction(() => !document.querySelector('#tactical-grimoire')?.open);

      // Grimoire: extreme drag clamping without viewport escape
      await page.click('[data-choice="intent:spell"]');
      await page.waitForSelector('#tactical-grimoire[open]');
      const handleBox = await page.locator('#tactical-grimoire .drag-handle').boundingBox();
      assert.ok(handleBox, 'Grimoire drag handle has bounding box');
      const hx = handleBox.x + handleBox.width / 2;
      const hy = handleBox.y + handleBox.height / 2;
      await page.mouse.move(hx, hy);
      await page.mouse.down();
      await page.mouse.move(hx - 1500, hy - 1500, { steps: 4 });
      await page.mouse.up();
      const topLeftRect = await page.locator('#tactical-grimoire').boundingBox();
      assert.ok(topLeftRect.x >= 0 && topLeftRect.y >= 0, `Grimoire clamped inside top-left at ${viewport.width}x${viewport.height}`);

      const handleBox2 = await page.locator('#tactical-grimoire .drag-handle').boundingBox();
      await page.mouse.move(handleBox2.x + handleBox2.width / 2, handleBox2.y + handleBox2.height / 2);
      await page.mouse.down();
      await page.mouse.move(viewport.width + 1200, viewport.height + 1200, { steps: 4 });
      await page.mouse.up();
      const botRightRect = await page.locator('#tactical-grimoire').boundingBox();
      assert.ok(botRightRect.x + botRightRect.width <= viewport.width + 0.5, `Grimoire clamped inside right edge at ${viewport.width}x${viewport.height}`);
      assert.ok(botRightRect.y + botRightRect.height <= viewport.height + 0.5, `Grimoire clamped inside bottom edge at ${viewport.width}x${viewport.height}`);

      await page.click('#grimoire-close');
      await page.waitForFunction(() => !document.querySelector('#tactical-grimoire')?.open);

      // Trigger settlement and verify 8 battalion cards render without overlap
      await page.click('[data-choice="inspect:tactical"]');
      await page.waitForSelector('[data-choice="tactical-more:auto"]');
      await page.click('[data-choice="tactical-more:auto"]');
      await page.waitForSelector('#scene-ui.combat-result.tactical-result');

      const layout = await page.evaluate(() => {
        const cards = [...document.querySelectorAll('#scene-ui.combat-result .result-force-card')].map(el => el.getBoundingClientRect().toJSON());
        const overlaps = [];
        for (let i = 0; i < cards.length; i++) {
          for (let j = i + 1; j < cards.length; j++) {
            const a = cards[i];
            const b = cards[j];
            if (a.right > b.left + 1 && b.right > a.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1) {
              overlaps.push([i, j]);
            }
          }
        }
        const modal = document.querySelector('#scene-ui.combat-result').getBoundingClientRect().toJSON();
        return { cardCount: cards.length, overlaps, modal };
      });
      assert.equal(layout.cardCount, 8);
      assert.deepEqual(layout.overlaps, [], `No overlap among 8 battalion cards at ${viewport.width}x${viewport.height}`);
      assert.ok(layout.modal.left >= -0.5 && layout.modal.right <= viewport.width + 0.5, `Settlement fits horizontally at ${viewport.width}x${viewport.height}`);
    });
  }
});
