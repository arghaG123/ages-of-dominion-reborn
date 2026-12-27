import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import data from '../src/data/reference-data.json' with { type: 'json' };
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import heroBodies from '../src/data/hero-bodies-20261011.json' with { type: 'json' };
import { command, newCampaign } from '../src/core/campaign.js';
import { SAVE_KEY, VIEW_KEY, encode } from '../src/core/save.js';
import { drawHeroRoom, heroBody } from '../src/client/hero-room.js';
import { deploymentRosterState } from '../src/client/tactical-ui.js';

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

let serverProc = null;
let baseUrl = '';
let browser = null;

async function ensureHarness() {
  if (!serverProc) {
    const port = await getFreePort();
    serverProc = spawn(process.execPath, ['scripts/serve.mjs', '--port', String(port)], {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    await new Promise((resolve, reject) => {
      let stdout = '';
      serverProc.stdout.on('data', chunk => {
        stdout += String(chunk);
        const m = stdout.match(/http:\/\/127\.0\.0\.1:\d+/);
        if (m) {
          baseUrl = m[0];
          resolve();
        }
      });
      serverProc.on('error', reject);
      setTimeout(() => reject(new Error(`Server failed to start: ${stdout}`)), 10000);
    });
  }
  if (!browser) {
    const chromium = await loadPlaywrightChromium();
    const executablePath = findChromeExecutable();
    browser = await chromium.launch({
      headless: true,
      ...(executablePath ? { executablePath } : {}),
    });
  }
  return { baseUrl, browser };
}

after(async () => {
  if (browser) await browser.close().catch(() => {});
  if (serverProc) serverProc.kill();
});

const ROOT = path.resolve('.');
const readText = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const fresh = (seed = 2026) => newCampaign(contract, data, 1000, seed, 'grasslands');
const act = (state, id, type, payload = {}) => command(state, { id, type, payload }, state.clock, data);

test('F04 deploymentRosterState exposes normalized reserves with full stats before and after SWAP_BATTLE_RESERVE', () => {
  let state = fresh();
  state.plots.find(p => p.type === null).type = 'barracks';
  state.plots.find(p => p.type === 'barracks').level = 2;
  state.army = [
    { id: 'army-1', kind: 'role', type: 'melee', age: 0, count: 12, rank: 0, xp: 0 },
    { id: 'army-2', kind: 'role', type: 'ranged', age: 0, count: 8, rank: 1, xp: 60 },
    { id: 'army-3', kind: 'role', type: 'heavy', age: 0, count: 4, rank: 0, xp: 0 },
    { id: 'army-4', kind: 'creature', type: 'wolf', age: 0, count: 9, rank: 2, xp: 180 },
  ];
  state = act(state, 'duel-open', 'START_DUEL');
  const before = deploymentRosterState(state.battle, state.army);
  assert.equal(before.fieldedAllies.length, 3);
  assert.equal(before.reserves.length, 1);
  assert.equal(before.reserves[0].id, 'army-4');
  assert.equal(before.reserves[0].rank, 2);
  assert.ok(Number.isFinite(before.reserves[0].atk));

  state = act(state, 'duel-swap', 'SWAP_BATTLE_RESERVE', { reserveId: 'army-4', fieldedId: 'army-1' });
  const after = deploymentRosterState(state.battle, state.army);
  assert.equal(after.fieldedAllies.length, 3);
  assert.equal(after.fieldedAllies.some(s => s.id === 'army-4'), true);
  assert.equal(after.reserves.length, 1);
  assert.equal(after.reserves[0].id, 'army-1');

  let skirmish = fresh();
  skirmish.plots.find(p => p.type === null).type = 'barracks';
  skirmish.plots.find(p => p.type === 'barracks').level = 2;
  skirmish.army = structuredClone(state.army);
  skirmish = act(skirmish, 'sk-open', 'START_SKIRMISH');
  skirmish = act(skirmish, 'sk-swap', 'SWAP_BATTLE_RESERVE', { reserveId: 'army-4', fieldedId: 'army-1' });
  const skAfter = deploymentRosterState(skirmish.battle, skirmish.army);
  assert.equal(skAfter.fieldedAllies.some(s => s.id === 'sk-p-army-4'), true);
  assert.equal(skAfter.reserves.length, 1);
  assert.equal(skAfter.reserves[0].sourceId || skAfter.reserves[0].id, 'army-1');
});

test('War Duel preview, R03 Defense prep copy, U01-U04 5-icon nav, and 5C shootRange consistency in main.js', () => {
  const main = readText('src/client/main.js');
  const polish = readText('src/client/polish.css');

  // 1. War Duel preview uses state.war?.duelOffer instead of nonexistent state.duelPreview or hardcoded payout
  assert.doesNotMatch(main, /state\.duelPreview/);
  assert.doesNotMatch(main, /const duelGold = 180 \+ 40 \* state\.age/);
  assert.match(main, /const duelOffer = state\?\.war\?\.duelOffer \|\| null;/);
  assert.match(main, /Scout Duel opponent to preview pack & payout/);

  // 2. R03 multi-stack Defense copy
  assert.doesNotMatch(main, /deploy a Hero and one army stack/);
  assert.doesNotMatch(main, /Deploy the hero and one army stack/);
  assert.match(main, /deploy your Hero and army stacks/);

  // 3. U01-U04 at most 5 primary nav icons
  assert.match(main, /const primaryNav = \['kingdom', 'adventure', 'hero', 'army', 'war'\];/);
  assert.match(main, /const menuDestinations = \[\['forge', 'Forge'\], \['market', 'Market'\], \['story', 'Story'\], \['settings', 'Settings'\], \['help', 'Help'\], \['home', 'Campaign & saves'\]\];/);

  // 4. F04 SWAP_BATTLE_RESERVE UI dispatch
  assert.match(main, /act\('SWAP_BATTLE_RESERVE',\s*\{\s*reserveId,\s*fieldedId\s*\}\)/);
  assert.match(main, /deployment-reserve:/);
  assert.match(main, /swap-reserve:/);

  // 5. 5C shootRange and isLongRangeShot usage
  assert.match(main, /import \{[^}]*\bisLongRangeShot\b[^}]*\bshootRange\b[^}]*\} from '\.\.\/core\/battle\.js';/);
  assert.match(main, /shootRange\(battle,\s*actor\)/);

  // 6. Compact 825x375 CSS fixes & >=12px essential labels
  assert.match(polish, /#scene-ui\.game-status\.battle\.defense-status\s*\{\s*top:\s*60px;\s*left:\s*72px;/);
  assert.match(polish, /#scene-ui\.hero \.hero-inventory-panel \.hero-inventory-heading h2\s*\{[\s\S]*?position:\s*static;/);
  assert.doesNotMatch(polish, /hero-inventory-slots button\[data-hero-slot\]::after\s*\{[^}]*font-size:\s*7px/);
  assert.doesNotMatch(main, /'font-size':\s*(?:9|9\.5|10|11)\b/);
});

test('Workstream 2: Army Codex & Inspector fit cleanly without clipping across desktop viewports (1280x720, 1180x820, 1376x768) and compact 825x375', async () => {
  const polish = readText('src/client/polish.css');
  assert.match(polish, /\.army-creature-codex\s*\{[\s\S]*?height:\s*auto;\s*max-height:\s*calc\(100%\s*-\s*72px\s*-\s*min\(326px,\s*45vh\)\s*-\s*18px\);/);
  assert.match(polish, /\.roster-inspector\s*\{[\s\S]*?max-height:\s*min\(326px,\s*45vh\);\s*padding:\s*8px\s*10px;/);

  const { baseUrl: url, browser: pw } = await ensureHarness();
  const state = fresh(2026);
  state.age = 6;
  state.story.flags.enteredValley = true;
  state.story.flags.tutorialDone = true;
  state.tutorial = { step: 99, skipped: true, completed: true };
  state.plots.find(p => p.type === null).type = 'barracks';
  state.plots.find(p => p.type === 'barracks').level = 2;
  state.resources = { food: 50000, wood: 50000, stone: 50000, gold: 50000 };
  state.army = [
    { id: 'army-melee-6', kind: 'role', type: 'melee', age: 6, count: 15, rank: 1, xp: 80 },
    { id: 'army-ranged-6', kind: 'role', type: 'ranged', age: 6, count: 12, rank: 0, xp: 0 },
    { id: 'army-heavy-6', kind: 'role', type: 'heavy', age: 6, count: 8, rank: 2, xp: 200 },
  ];
  const encoded = encode(state, data);

  const context = await pw.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  try {
    const page = await context.newPage();
    await page.addInitScript(({ saveKey, viewKey, save }) => {
      localStorage.setItem(saveKey, save);
      localStorage.setItem(viewKey, 'army');
    }, { saveKey: SAVE_KEY, viewKey: VIEW_KEY, save: encoded });

    await page.goto(`${url}/`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => Boolean(document.querySelector('#app')?.dataset?.view), null, { timeout: 10000 });
    const cont = page.locator('[data-choice="continue"]').first();
    if (await cont.isVisible().catch(() => false)) {
      await cont.click();
      await page.waitForTimeout(150);
    }
    const curView = await page.evaluate(() => document.querySelector('#app')?.dataset?.view);
    if (curView !== 'army') {
      await page.locator('#nav [data-choice="nav:army"]').first().click();
    }
    await page.waitForSelector('#app[data-view="army"]', { timeout: 5000 });

    for (const [w, h] of [[1280, 720], [1180, 820], [1376, 768]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(100);
      const metrics = await page.evaluate(() => {
        const codex = document.querySelector('#board .army-creature-codex');
        const codexGrid = document.querySelector('#board .army-creature-codex-grid');
        const inspector = document.querySelector('#board .roster-inspector');
        const cards = [...document.querySelectorAll('#board .army-codex-creature')];
        const codexRect = codex.getBoundingClientRect();
        const inspectorRect = inspector.getBoundingClientRect();
        const lastCardRect = cards[cards.length - 1].getBoundingClientRect();
        const names = cards.map(c => c.querySelector('span')?.textContent?.trim() || '');
        const spanFontSizes = cards.map(c => parseFloat(getComputedStyle(c.querySelector('span')).fontSize));
        const buttons = [...inspector.querySelectorAll('button')];
        const minButtonHeight = buttons.length ? Math.min(...buttons.map(b => b.getBoundingClientRect().height)) : 0;
        const statLabels = [...inspector.querySelectorAll('dl dt, dl dd')].map(el => el.getBoundingClientRect());
        const inspectorLastBottom = statLabels.length ? Math.max(...statLabels.map(r => r.bottom)) : 0;
        return {
          codexTop: codexRect.top,
          codexBottom: codexRect.bottom,
          inspectorTop: inspectorRect.top,
          inspectorBottom: inspectorRect.bottom,
          clearance: inspectorRect.top - codexRect.bottom,
          codexGridScrollHeight: codexGrid.scrollHeight,
          codexGridClientHeight: codexGrid.clientHeight,
          lastCardBottom: lastCardRect.bottom,
          inspectorScrollHeight: inspector.scrollHeight,
          inspectorClientHeight: inspector.clientHeight,
          inspectorLastBottom,
          cardCount: cards.length,
          names,
          minSpanFontPx: Math.min(...spanFontSizes),
          minButtonHeight,
        };
      });
      assert.equal(metrics.cardCount, 8, `${w}x${h}: expected 8 creature cards`);
      assert.deepEqual(metrics.names, ['Wolf', 'Bandit', 'Bear', 'Harpy', 'Golem', 'Griffin', 'Wyvern', 'Drone']);
      assert.ok(metrics.codexBottom <= metrics.inspectorTop - 4, `${w}x${h}: codex (${metrics.codexBottom}) must clear inspector (${metrics.inspectorTop}) by >=4px`);
      assert.ok(metrics.codexGridScrollHeight <= metrics.codexGridClientHeight + 2, `${w}x${h}: codex grid clipped (${metrics.codexGridScrollHeight} > ${metrics.codexGridClientHeight})`);
      assert.ok(metrics.lastCardBottom <= metrics.codexBottom + 0.5, `${w}x${h}: last codex card (${metrics.lastCardBottom}) exceeds codex (${metrics.codexBottom})`);
      assert.ok(metrics.inspectorScrollHeight <= metrics.inspectorClientHeight + 2, `${w}x${h}: inspector clipped (${metrics.inspectorScrollHeight} > ${metrics.inspectorClientHeight})`);
      assert.ok(metrics.inspectorLastBottom <= metrics.inspectorBottom + 0.5, `${w}x${h}: inspector stats (${metrics.inspectorLastBottom}) clipped below (${metrics.inspectorBottom})`);
      assert.ok(metrics.minSpanFontPx >= 12, `${w}x${h}: creature name font ${metrics.minSpanFontPx}px < 12px`);
      assert.ok(metrics.minButtonHeight >= 44, `${w}x${h}: inspector button height ${metrics.minButtonHeight}px < 44px`);
    }

    // Compact 825x375 collision-free check
    await page.setViewportSize({ width: 825, height: 375 });
    await page.waitForTimeout(100);
    const compact = await page.evaluate(() => {
      const codex = document.querySelector('#board .army-creature-codex').getBoundingClientRect();
      const inspector = document.querySelector('#board .roster-inspector').getBoundingClientRect();
      const shelf = document.querySelector('#board .army-roster-shelf').getBoundingClientRect();
      return {
        codexHeight: codex.height,
        codexBottom: codex.bottom,
        inspectorTop: inspector.top,
        codexLeft: codex.left,
        shelfRight: shelf.right,
      };
    });
    assert.ok(compact.codexHeight >= 110, `825x375: codex height (${compact.codexHeight}) collapsed`);
    assert.ok(compact.codexBottom <= compact.inspectorTop - 4, `825x375: codex (${compact.codexBottom}) overlaps inspector (${compact.inspectorTop})`);
    assert.ok(compact.shelfRight <= compact.codexLeft - 4, `825x375: shelf (${compact.shelfRight}) overlaps codex (${compact.codexLeft})`);
  } finally {
    await context.close();
  }
});

test('Workstream 1: Hero wearable prop masking for class-ranger-ancient-v2, class-healer-mech, and disjoint boot foot masks across all 8 classes', () => {
  const makeElement = () => function element(name, attributes = {}) {
    return {
      name,
      attributes: { ...attributes },
      children: [],
      append(...kids) { this.children.push(...kids); },
      setAttribute(k, v) { this.attributes[k] = String(v); },
      getAttribute(k) { return this.attributes[k] ?? null; },
    };
  };
  const collect = (node, pred, out = []) => {
    if (pred(node)) out.push(node);
    for (const c of node.children || []) collect(c, pred, out);
    return out;
  };
  const element = makeElement();

  // 1. class-ranger-ancient-v2 (Bronze Age weapon) produces weapon prop masking
  {
    const world = element('svg');
    const state = {
      age: 1,
      hero: {
        class: 'ranger',
        equip: { weapon: { id: 'bronze-bow', kind: 'gear', slot: 'weapon', age: 1 } },
      },
    };
    drawHeroRoom(world, element, { state, cssScale: 1, portraitCard: () => null, pendingPortrait: () => null });
    const heroGroup = collect(world, n => n.name === 'g' && n.attributes['data-actor'] === 'ranger')[0];
    assert.ok(heroGroup);
    assert.equal(heroGroup.attributes['data-prop-replaced'], 'weapon');
    const bodyImg = collect(heroGroup, n => n.name === 'image' && n.attributes['data-body'])[0];
    assert.equal(bodyImg.attributes['data-body'], 'class-ranger-ancient-v2');
    assert.equal(bodyImg.attributes.href, 'assets/derivatives/visual-repair-20261221/bodies/class-ranger-ancient-v2-nobow.png', 'ranger ancient swaps to clean bow-free derivative when weapon is equipped');
  }

  // 2. class-healer-mech (Future Age offhand emitter) produces offhand prop masking
  {
    const world = element('svg');
    const state = {
      age: 7,
      hero: {
        class: 'healer',
        equip: { offhand: { id: 'future-emitter', kind: 'gear', slot: 'offhand', age: 7 } },
      },
    };
    drawHeroRoom(world, element, { state, cssScale: 1, portraitCard: () => null, pendingPortrait: () => null });
    const heroGroup = collect(world, n => n.name === 'g' && n.attributes['data-actor'] === 'healer')[0];
    assert.ok(heroGroup);
    assert.match(heroGroup.attributes['data-prop-replaced'] || '', /\boffhand\b/);
    const bodyImg = collect(heroGroup, n => n.name === 'image' && n.attributes['data-body'])[0];
    assert.equal(bodyImg.attributes['data-body'], 'class-healer-mech');
    assert.equal(bodyImg.attributes.href, 'assets/derivatives/visual-repair-20261221/bodies/class-healer-mech-nooffhand.png', 'healer mech swaps to clean basket-free derivative when offhand is equipped');
  }

  // 3. Disjoint left/right data-boot-mask rects cover both foot bounds across all 8 classes
  for (const classId of Object.keys(heroBodies.bodies)) {
    const world = element('svg');
    const state = {
      age: 0,
      hero: {
        class: classId,
        equip: { boots: { id: `boots-${classId}`, kind: 'gear', slot: 'boots', age: 0 } },
      },
    };
    drawHeroRoom(world, element, { state, cssScale: 1, portraitCard: () => null, pendingPortrait: () => null });
    const heroGroup = collect(world, n => n.name === 'g' && n.attributes['data-actor'] === classId)[0];
    const bodyImg = collect(heroGroup, n => n.name === 'image' && n.attributes['data-body'])[0];
    const bSpec = heroBody(classId, 0);
    const bx = Number(bodyImg.attributes.x);
    const by = Number(bodyImg.attributes.y);
    const bw = Number(bodyImg.attributes.width);
    const bh = Number(bodyImg.attributes.height);
    const footY = by + bh * bSpec.foot[1];
    const parseBounds = (node) => {
      if (node.name === 'polygon') {
        const pts = String(node.attributes.points || '').trim().split(/\s+/).map(p => p.split(',').map(Number));
        const xs = pts.map(p => p[0]);
        const ys = pts.map(p => p[1]);
        return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
      }
      const x0 = Number(node.attributes.x);
      const y0 = Number(node.attributes.y);
      return { x0, x1: x0 + Number(node.attributes.width), y0, y1: y0 + Number(node.attributes.height) };
    };
    const leftMask = collect(heroGroup, n => (n.name === 'polygon' || n.name === 'rect') && n.attributes['data-boot-mask'] === 'left')[0];
    const rightMask = collect(heroGroup, n => (n.name === 'polygon' || n.name === 'rect') && n.attributes['data-boot-mask'] === 'right')[0];
    assert.ok(leftMask && rightMask, `${classId}: missing data-boot-mask left/right shapes`);
    const { x0: lx0, x1: lx1, y1: ly1 } = parseBounds(leftMask);
    const { x0: rx0, x1: rx1, y1: ry1 } = parseBounds(rightMask);
    assert.ok(lx1 > lx0 && rx1 > rx0, `${classId}: boot masks have positive width`);
    assert.ok(lx1 < rx0, `${classId}: left boot mask (${lx1}) must stay strictly left of right boot mask (${rx0})`);
    assert.ok(ly1 >= footY && ry1 >= footY, `${classId}: boot masks cover foot baseline (${footY})`);
    if (bSpec.bootFeet?.left && bSpec.bootFeet?.right) {
      const lcx = bx + bw * bSpec.bootFeet.left[0];
      const rcx = bx + bw * bSpec.bootFeet.right[0];
      assert.ok(lcx >= lx0 && lcx <= lx1, `${classId}: left boot mask [${lx0},${lx1}] covers left foot center (${lcx})`);
      assert.ok(rcx >= rx0 && rcx <= rx1, `${classId}: right boot mask [${rx0},${rx1}] covers right foot center (${rcx})`);
    }
  }
});
