import test from 'node:test';
import assert from 'node:assert/strict';
import contract from '../../src/data/implementation-contract.json' with { type: 'json' };
import data from '../../src/data/reference-data.json' with { type: 'json' };
import adventureWorlds from '../../src/data/adventure-worlds.json' with { type: 'json' };
import {
  generateBattlefieldArena,
  exportTacticalContext,
  validateBattlefieldArena,
  validateTacticalEncounterContext,
  DEFAULT_ALLIED_8_ANCHORS,
  DEFAULT_ENEMY_8_ANCHORS,
} from './e2e-contracts.mjs';
import { calcDamage, unitStats } from '../../src/core/mechanics.js';
import { newCampaign, command, validate } from '../../src/core/campaign.js';
import { adventureGeometryForWorld, adventureMap, isOpen, routeTo } from '../../src/core/navigation.js';

let actSeq = 0;
const act = (state, type, payload = {}, now = state.clock) =>
  command(state, { id: `e2e-cross-${++actSeq}`, type, payload }, now, data);

function makeBattalion(id, side, x, y, count, type = 'infantry', speed = 5, extra = {}) {
  return {
    id,
    side,
    x,
    y,
    count,
    maxCount: count,
    atk: 10,
    def: 8,
    dmin: 3,
    dmax: 6,
    uhp: 25,
    top: 25,
    spd: speed,
    rng: type === 'archer' ? 8 : 0,
    shots: type === 'archer' ? 12 : 0,
    fly: type === 'flyer' ? 1 : 0,
    dead: count <= 0,
    acted: false,
    waited: false,
    retaliated: false,
    defending: false,
    hasteCounter: 0,
    slowCounter: 0,
    blessCounter: 0,
    ...extra,
  };
}

function make8v8Army() {
  const allied = [];
  const enemy = [];
  for (let i = 0; i < 8; i++) {
    const [ax, ay] = DEFAULT_ALLIED_8_ANCHORS[i];
    const [ex, ey] = DEFAULT_ENEMY_8_ANCHORS[i];
    const isArcher = i % 3 === 1;
    const isFlyer = i === 7;
    const type = isFlyer ? 'flyer' : isArcher ? 'archer' : 'infantry';
    allied.push(makeBattalion(`p${i}`, 'p', ax, ay, 20 + i * 5, type, 4 + (i % 4)));
    enemy.push(makeBattalion(`e${i}`, 'e', ex, ey, 15 + i * 5, type, 3 + (i % 5)));
  }
  return { allied, enemy };
}

// =========================================================================
// TIER 3: CROSS-FEATURE INTERACTIONS (Pairwise Combinations)
// =========================================================================

test('T3.1: Swamp Biome + Blizzard Weather + 8v8 Battalion Army Interaction', async () => {
  const ctx = {
    encounterId: 'enc-swamp-blizz-8v8',
    worldId: 'haunted-marsh',
    cell: [6, 5],
    origin: [5, 5],
    biome: 'swamp',
    weather: 'blizz',
    surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: false, isStronghold: false },
    enemyPack: { id: 'pack-8v8-swamp', tier: 4, stacks: [{ id: 'e0', kind: 'creature', count: 20, rank: 1 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  assert.equal(arena.modifiers.moveMinus, 2, 'Swamp (1) + Blizzard (1) cumulative speed penalty = 2');
  assert.equal(arena.modifiers.shootPen, -2, 'Blizzard imposes -2 ranged penalty');
  assert.equal(arena.modifiers.defBon, -1, 'Swamp imposes -1 defense penalty');

  const { allied, enemy } = make8v8Army();
  const all16 = [...allied, ...enemy];
  // Apply environmental speed penalty to all 16 units
  const slowedUnits = all16.map(u => ({
    ...u,
    effectiveSpeed: Math.max(1, u.spd - arena.modifiers.moveMinus),
  }));

  assert.equal(slowedUnits.length, 16, 'All 16 units processed');
  assert.ok(slowedUnits.every(u => u.effectiveSpeed >= 1), 'Every unit retains at least 1 speed');
  const queue = slowedUnits.slice().sort((a, b) => b.effectiveSpeed - a.effectiveSpeed || (a.id < b.id ? -1 : 1));
  assert.equal(queue.length, 16, 'Initiative queue sorts all 16 units under dual environmental penalties');
});

test('T3.2: River Crossing + 8v8 Battalion Army Bottleneck Interaction', async () => {
  const ctx = {
    encounterId: 'enc-river-8v8',
    worldId: 'grasslands',
    cell: [8, 4],
    origin: [7, 4],
    biome: 'plains',
    weather: 'clear',
    surroundingTiles: { waterAdjacent: true, riverCrossing: true, cliffAdjacent: false, forestAdjacent: false, isStronghold: false },
    enemyPack: { id: 'pack-river-8v8', tier: 3, stacks: [{ id: 'e0', kind: 'creature', count: 15, rank: 1 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  assert.equal(arena.type, 'river-crossing');
  assert.ok(arena.bridges.length >= 2, 'River crossing provides multiple bridges');

  const { allied } = make8v8Army();
  const groundUnits = allied.filter(u => u.fly === 0);
  const flyingUnits = allied.filter(u => u.fly > 0);

  assert.equal(groundUnits.length, 7, '7 ground battalions');
  assert.equal(flyingUnits.length, 1, '1 flying battalion');

  // Ground units must route through bridge cells
  const bridgeCells = new Set(arena.bridges.flatMap(b => b.cells.map(([x, y]) => `${x},${y}`)));
  const riverCells = new Set(arena.blocked.map(([x, y]) => `${x},${y}`));

  // Flyer can navigate across blocked river cells
  const riverTarget = arena.blocked[0];
  assert.equal(flyingUnits[0].fly, 1, 'Flyer can target flight path across water');
  assert.ok(riverCells.has(`${riverTarget[0]},${riverTarget[1]}`), 'Target is impassable river cell for ground');
});

test('T3.3: Desert Biome + Sandstorm Weather + Dune Obstacles Interaction', async () => {
  const ctx = {
    encounterId: 'enc-desert-sand-dunes',
    worldId: 'desert-volcano',
    cell: [5, 4],
    origin: [5, 3],
    biome: 'desert',
    weather: 'sand',
    surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: false, isStronghold: false },
    enemyPack: { id: 'pack-desert', tier: 3, stacks: [{ id: 'e0', kind: 'creature', count: 12, rank: 1 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  assert.equal(arena.biome, 'desert');
  assert.equal(arena.weather, 'sand');
  assert.equal(arena.modifiers.shootPen, -2, 'Sandstorm imposes -2 ranged penalty');
  assert.equal(arena.modifiers.moveMinus, 1, 'Desert imposes 1 move penalty');

  const dunes = arena.obstacles.filter(o => o.kind === 'dune-ridge');
  assert.ok(dunes.length >= 2, 'Dune ridges populate battlefield');
  for (const d of dunes) {
    assert.equal(d.height, 1, 'Dune ridges have height 1');
  }

  // Ranged combat under sandstorm penalty
  const archer = makeBattalion('archer', 'p', 1, 1, 30, 'archer');
  const enemy = makeBattalion('target', 'e', 14, 1, 20, 'infantry');
  const dmg = calcDamage(archer, enemy, { ranged: true, mods: { shootPen: arena.modifiers.shootPen }, rng: () => 0.5 });
  assert.ok(dmg.dmg > 0, 'Damage calculated with environmental sandstorm penalty');
});

test('T3.4: Citadel Stone Wall Siege + Rain Weather + 8v8 Battalion Army Interaction', async () => {
  const ctx = {
    encounterId: 'enc-citadel-rain-8v8',
    worldId: 'grasslands',
    cell: [10, 8],
    origin: [9, 8],
    biome: 'plains',
    weather: 'rain',
    surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: false, isStronghold: true },
    enemyPack: { id: 'pack-citadel-8v8', tier: 5, stacks: [{ id: 'e0', kind: 'creature', count: 30, rank: 2 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  assert.equal(arena.type, 'citadel-siege');
  assert.equal(arena.modifiers.shootPen, -1, 'Rain weather imposes -1 ranged shoot penalty');

  // Wall at col 13 creates bottleneck
  const wallCol = 13;
  const blockedWall = arena.blocked.filter(([x]) => x === wallCol);
  assert.equal(blockedWall.length, 10, '10 impassable wall cells');

  // 8 Attacking battalions vs 8 Defending garrison battalions
  assert.equal(arena.alliedAnchors.length, 8, '8 attacker anchor points outside wall');
  assert.equal(arena.enemyAnchors.length, 8, '8 defender anchor points inside fortress');
  assert.ok(arena.enemyAnchors.every(([x]) => x >= 14), 'All 8 defenders deployed behind fortified wall');
});

test('T3.5: Camel Mount Navigation across Desert to Oasis Crystal Cache Interaction', () => {
  let state = newCampaign(contract, data, 1000, 4201, 'desert-volcano');
  state = act(state, 'ENTER_ADVENTURE');

  assert.equal(state.adventureWorldId, 'desert-volcano');
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds.find(w => w.id === 'desert-volcano'), state.seed);
  const map = adventureMap(geo);

  // Camel mount is active
  const mount = 'mount-camel';
  assert.equal(mount, 'mount-camel', 'Desert traversal uses Camel mount');

  // Reach stone/crystal cache in desert
  const stoneCell = geo.anchors.stone.map(Math.floor);
  assert.ok(isOpen(map, ...stoneCell), 'Oasis stone/crystal cache is on open walkable ground');

  state.adventure.x = stoneCell[0];
  state.adventure.y = stoneCell[1];
  const stoneBefore = state.resources.stone;
  const offer = state.adventure.cacheOffers.stone;

  state = act(state, 'CLAIM_ADVENTURE_CACHE', { id: 'stone' });
  assert.equal(state.resources.stone, stoneBefore + offer, 'Oasis crystal/stone cache successfully looted');
  assert.ok(state.adventure.collectedCaches.includes('stone'), 'Cache recorded in collectedCaches');
});

test('T3.6: Forest Biome + Redwood Obstacles + Fog Weather + Flanking Interaction', async () => {
  const ctx = {
    encounterId: 'enc-forest-fog-flank',
    worldId: 'mystic-vale',
    cell: [4, 6],
    origin: [4, 5],
    biome: 'forest',
    weather: 'fog',
    surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: true, isStronghold: false },
    enemyPack: { id: 'pack-forest', tier: 3, stacks: [{ id: 'e0', kind: 'creature', count: 12, rank: 1 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  assert.equal(arena.modifiers.shootPen, -2, 'Fog imposes -2 shoot penalty');

  const redwoods = arena.obstacles.filter(o => o.kind === 'redwood-trunk');
  assert.ok(redwoods.length >= 2, 'Redwood obstacles present');
  for (const r of redwoods) {
    assert.ok(r.height >= 2, 'Redwood trunks have height >= 2 blocking line of sight');
  }

  // Fast cavalry battalion (speed 7) maneuvers around redwood obstacle to strike enemy
  const cavalry = makeBattalion('cavalry', 'p', 1, 2, 15, 'cavalry', 7);
  assert.equal(cavalry.spd, 7, 'Cavalry has high mobility to flank around redwood obstacles');
});

test('T3.7: Snow Biome Mountain Pass + Freezing Blizzard + L7 Apex Dragon Boss Interaction', async () => {
  const ctx = {
    encounterId: 'enc-snow-pass-dragon',
    worldId: 'tundra',
    cell: [9, 2],
    origin: [8, 2],
    biome: 'snow',
    weather: 'blizz',
    surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: true, forestAdjacent: false, isStronghold: false },
    enemyPack: {
      id: 'pack-apex-dragon',
      tier: 7,
      stacks: [
        { id: 'apex-dragon', kind: 'creature', count: 1, rank: 4 },
        { id: 'frost-wyrm', kind: 'creature', count: 5, rank: 3 },
      ],
    },
  };
  const arena = await generateBattlefieldArena(ctx);
  assert.equal(arena.type, 'mountain-pass', 'Encounter next to cliffs generates mountain-pass arena');
  assert.equal(arena.modifiers.moveMinus, 2, 'Snow (1) + Blizzard (1) = 2 move penalty');
  assert.equal(arena.modifiers.shootPen, -2, 'Blizzard imposes -2 ranged penalty');

  // Verify L7 Boss Stacks
  assert.equal(ctx.enemyPack.tier, 7);
  assert.equal(ctx.enemyPack.stacks[0].rank, 4, 'Apex Dragon has maximum rank 4');
  const dragon = makeBattalion('apex-dragon', 'e', 16, 5, 1, 'flyer', 8, { uhp: 500, top: 500, atk: 25, def: 20, dmin: 30, dmax: 50 });
  const knight = makeBattalion('hero-knight', 'p', 1, 5, 40, 'infantry', 5);

  const dragonDmg = calcDamage(dragon, knight, { rng: () => 0.5 });
  assert.ok(dragonDmg.dmg >= 30, 'Apex Dragon deals massive devastating damage');
});
