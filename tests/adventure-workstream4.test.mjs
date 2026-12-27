import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import data from '../src/data/reference-data.json' with { type: 'json' };
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import adventureWorlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import { command, dailyMoves, newCampaign } from '../src/core/campaign.js';
import { adventureGeometryForWorld, adventureLayoutIndex, adventureMap, isOpen, routeTo, stepCost } from '../src/core/navigation.js';
import { canConfirmRoute } from '../src/client/screen-presentation.js';
import { segmentAdventureRoute } from '../src/client/adventure-presentation.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function functionSource(source, name) {
  const token = `function ${name}(`;
  const start = source.indexOf(token);
  assert.ok(start >= 0, `missing function ${name}`);
  const paramsClose = source.indexOf(')', start + token.length - 1);
  const open = source.indexOf('{', paramsClose);
  let depth = 0;
  for (let i = open; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1;
    else if (source[i] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`unterminated function ${name}`);
}

test('W4-1: Hero animated faction ground ring/pennant & non-clipped color-coded enemy danger badges', () => {
  const main = read('src/client/main.js');
  const polish = read('src/client/polish.css');

  // Hero ring & pennant rendered for both mounted and on-foot
  const advFn = functionSource(main, 'adventure');
  assert.match(advFn, /data-hero-faction-ring': '1'/);
  assert.match(advFn, /data-hero-ring-pulse': '1'/);
  assert.match(advFn, /data-map-marker': 'traveler'/);
  assert.match(advFn, /data-player-banner': 'hero'/);
  assert.match(polish, /@keyframes adventure-hero-ring-pulse\s*\{/);
  assert.match(polish, /#app\[data-reduced-motion="on"\] [\s\S]*?\.adventure-hero-ring-pulse/);
  assert.match(polish, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.adventure-hero-ring-pulse/);

  // Enemy badge includes color-coded danger dot and edge-clamped coordinates
  const anchorFn = functionSource(main, 'paintAdventureAnchor');
  assert.match(anchorFn, /adventure-guard-danger-dot/);
  assert.match(anchorFn, /data-danger-dot/);
  assert.match(anchorFn, /Math\.max\(4,\s*Math\.min\(srcW - badgeW - 4/);
  assert.match(anchorFn, /Math\.max\(4,\s*Math\.min\(srcH - badgeH - 4/);
});

test('W4-2: Base daily moves = 8 and multi-turn route confirmation marches today segment when moves > 0', () => {
  let state = newCampaign(contract, data, 1000, 4242, 'grasslands');
  assert.equal(dailyMoves(state, data), 8);
  state = command(state, { id: 'enter', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);
  assert.equal(state.adventure.moves, 8);
  state.adventure.moves = 2;
  state = command(state, { id: 'dawn', type: 'END_DAY', payload: {} }, 2000, data);
  assert.equal(state.adventure.moves, 8);

  const main = read('src/client/main.js');
  assert.doesNotMatch(main, /a day allows \$\{dayCap\}/, 'multi-turn routes no longer block with day-cap message');
  const planFn = functionSource(main, 'adventureRouteTurnPlan');
  const execFn = functionSource(main, 'executeAdventureRouteMove');

  const grass = adventureWorlds.find(w => w.id === 'grasslands');
  const geo = adventureGeometryForWorld(contract.geometry.adventure, grass, state.seed);
  const map = adventureMap(geo);
  for (const gk of [...map.guards]) map.guards.delete(gk);
  const start = [state.adventure.x, state.adventure.y];
  const fullRoute = routeTo(map, start, [1, 3]);
  assert.ok(fullRoute.cost > 8, 'cross-valley route exceeds daily moves');

  // Execute with moves = 3 -> should march today's green segment immediately
  state.adventure.moves = 3;
  let movedArgs = null;
  const said = [];
  const sandbox = {
    state,
    travelPreview: { path: fullRoute.cells, cells: fullRoute.cells, cost: fullRoute.cost, destination: 'Glacial Pass Arch' },
    travelMotion: null,
    motionTime: 0,
    adventurePanelRequested: false,
    adventureCameraView: { followTravel: false, center: null },
    canConfirmRoute,
    segmentAdventureRoute,
    stepCost,
    adventureGeometryForCampaign: () => geo,
    adventureMap: g => adventureMap(g),
    adventureTravelMotion: () => null,
    isAdventureReducedMotion: () => true,
    setPanel: () => {},
    render: () => {},
    say: msg => said.push(msg),
    act: (type, payload) => {
      movedArgs = { type, payload };
      state = command(state, { id: `m-${state.revision}`, type, payload }, 3000, data);
      sandbox.state = state;
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(`${planFn}\n${execFn}\nvar ok = executeAdventureRouteMove();`, sandbox);
  assert.equal(sandbox.ok, true, 'multi-turn route confirm executes when moves > 0');
  assert.equal(movedArgs?.type, 'MOVE');
  const expectedSeg = segmentAdventureRoute(start, fullRoute.cells, (cell, _i, prev) => stepCost(map, prev || start, cell), 3);
  assert.deepEqual(movedArgs.payload.path, expectedSeg.currentTurnCells);
  assert.deepEqual([state.adventure.x, state.adventure.y], expectedSeg.currentTurnCells.at(-1));
  assert.ok(state.adventure.moves < 3);

  // With moves = 0 -> refuses move and gives clear End Day message
  state.adventure.moves = 0;
  sandbox.state = state;
  sandbox.travelPreview = { path: [[state.adventure.x + 1, state.adventure.y]], cells: [[state.adventure.x + 1, state.adventure.y]], cost: 1 };
  movedArgs = null;
  said.length = 0;
  vm.runInContext(`var blocked = executeAdventureRouteMove();`, sandbox);
  assert.equal(sandbox.blocked, false);
  assert.equal(movedArgs, null);
  assert.match(said[0], /End the day/i);
});

test('W4-3: Grasslands river/bridge pathing, mill/town registration, and integrated shrine aura', () => {
  const grass = adventureWorlds.find(w => w.id === 'grasslands');
  const town = grass.geometry.sites.find(s => s.id === 'town');
  const mill = grass.geometry.sites.find(s => s.id === 'mill');
  assert.deepEqual(town.rect, [7, 1, 3, 1]);
  assert.deepEqual(town.approach, [8, 2]);
  assert.deepEqual(mill.rect, [4.35, 4.05, 1.5, 0.65]);
  assert.deepEqual(mill.approach, [5, 3]);

  const seen = new Set();
  for (let seed = 0; seed < 512 && seen.size < 20; seed += 1) {
    const idx = adventureLayoutIndex(grass, seed);
    if (seen.has(idx)) continue;
    seen.add(idx);
    const geo = adventureGeometryForWorld(contract.geometry.adventure, grass, seed);
    const map = adventureMap(geo);
    for (const gk of [...map.guards]) map.guards.delete(gk);
    const hero = geo.anchors.hero.map(Math.floor);

    assert.equal(isOpen(map, 7, 3), false, 'open water [7,3] is blocked');
    assert.equal(isOpen(map, 10, 3), false, 'open water [10,3] is blocked');
    assert.equal(isOpen(map, 9, 2), false, 'citadel cliff [9,2] is blocked');

    const toTown = routeTo(map, hero, town.approach);
    assert.ok(toTown.cells.some(([x, y]) => (x === 8 && y === 3) || (x === 9 && y === 3)), `layout ${idx} route to town crosses central stone bridge`);
    assert.equal(toTown.cells.some(([x, y]) => (x === 7 && y === 3) || (x === 10 && y === 3)), false);

    const toMill = routeTo(map, hero, mill.approach);
    assert.ok(toMill.cells.some(([x, y]) => (x === 8 && y === 3) || (x === 9 && y === 3)), `layout ${idx} route to mill crosses central stone bridge`);

    const toEast = routeTo(map, hero, [13, 4]);
    assert.ok(toEast.cells.some(([x, y]) => (x === 11 && y === 4) || (x === 12 && y === 4)), `layout ${idx} route to east bank crosses east-river-arch`);
  }
  assert.equal(seen.size, 20);

  // Integrated shrine does not stamp obelisk sprite and shows interactive aura instead
  const main = read('src/client/main.js');
  const polish = read('src/client/polish.css');
  const siteFn = functionSource(main, 'paintAdventureSiteLayer');
  assert.match(siteFn, /placeShrineAura\(\);/);
  assert.match(siteFn, /site\.id !== 'shrine' && site\.representation !== 'painted-landmark'/);
  assert.match(polish, /\[data-painted-cover="grasslands-shrine-circle"\]\s*\{[\s\S]*?display:\s*none\s*!important;/);
});

test('W4-4: Hero card distinct Moves/XP/Mana bars, radial tooltips, and non-duplicated town copy', () => {
  const main = read('src/client/main.js');
  const polish = read('src/client/polish.css');

  // Distinct Moves, XP, Mana labeled meters
  const heroPanelFn = functionSource(main, 'paintAdventureHeroPanel');
  assert.match(heroPanelFn, /data-hero-meter="moves"/);
  assert.match(heroPanelFn, /data-hero-meter="xp"/);
  assert.match(heroPanelFn, /data-hero-meter="mana"/);
  assert.match(heroPanelFn, /hero-bar-move/);
  assert.match(heroPanelFn, /hero-bar-xp/);
  assert.match(heroPanelFn, /hero-bar-mana/);
  assert.doesNotMatch(heroPanelFn, /XP \$\{state\.hero\.xp\} · Mana/);
  assert.match(polish, /\.hero-bar-xp i/);

  // Radial HUD tooltips on quick actions & camera controls
  const quickFn = functionSource(main, 'paintAdventureQuickAccess');
  const camFn = functionSource(main, 'paintAdventureCameraControls');
  assert.match(quickFn, /control\.dataset\.tooltip\s*=\s*label/);
  assert.match(camFn, /control\.dataset\.tooltip\s*=/);
  assert.match(polish, /\.adventure-orbital-medallion\[data-tooltip\]::after/);
  assert.match(polish, /\.adventure-camera-button\[data-tooltip\]::after/);

  // Top-left realm banner does not duplicate "Citadel of Haven"
  const advFn = functionSource(main, 'adventure');
  const townBranchStart = advFn.indexOf('} else if (!worldOnly) {');
  assert.ok(townBranchStart >= 0);
  const townBranch = advFn.slice(townBranchStart, advFn.indexOf('paintAdventureMapCards()', townBranchStart));
  assert.doesNotMatch(townBranch, /Citadel of Haven/);
});
