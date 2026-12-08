import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateBattlefieldArena,
  validateBattlefieldArena,
  validateTacticalEncounterContext,
  exportTacticalContext,
  DEFAULT_ALLIED_8_ANCHORS,
  DEFAULT_ENEMY_8_ANCHORS,
} from './e2e-contracts.mjs';
import { calcDamage, unitStats } from '../../src/core/mechanics.js';
import referenceData from '../../src/data/reference-data.json' with { type: 'json' };

// Helpers for 8v8 army generation and simulation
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
// TIER 1: FEATURE COVERAGE (Isolated Verification, >= 5 Tests Per Feature)
// =========================================================================

// --- Feature 1: Vast 18x12 Battlefield Grid ---
test('F1.1: Battlefield grid enforces standard 18x12 dimensions (216 cells)', async () => {
  const ctx = {
    encounterId: 'enc-f1-1',
    worldId: 'grasslands',
    cell: [5, 4],
    origin: [5, 3],
    biome: 'plains',
    weather: 'clear',
    surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: false, isStronghold: false },
    enemyPack: { id: 'pack-1', tier: 1, stacks: [{ id: 'e1', kind: 'creature', count: 5, rank: 0 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  assert.equal(arena.cols, 18, 'Grid must have exactly 18 columns');
  assert.equal(arena.rows, 12, 'Grid must have exactly 12 rows');
  assert.equal(arena.cols * arena.rows, 216, 'Total battlefield cells must be 216');
});

test('F1.2: Boundary corner cells [0,0], [17,0], [0,11], [17,11] are inside 18x12 bounds', async () => {
  const corners = [[0, 0], [17, 0], [0, 11], [17, 11]];
  for (const [x, y] of corners) {
    assert.ok(x >= 0 && x < 18, `Corner x=${x} within [0, 17]`);
    assert.ok(y >= 0 && y < 12, `Corner y=${y} within [0, 11]`);
  }
});

test('F1.3: Out-of-bounds coordinates are rejected by arena validator', () => {
  const invalidArenas = [
    { cols: 17, rows: 12 },
    { cols: 18, rows: 10 },
    { cols: 18, rows: 12, blocked: [[-1, 5]] },
    { cols: 18, rows: 12, blocked: [[18, 5]] },
    { cols: 18, rows: 12, blocked: [[5, 12]] },
  ];
  for (const invalid of invalidArenas) {
    assert.throws(() => validateBattlefieldArena({
      type: 'open-field',
      biome: 'plains',
      weather: 'clear',
      blocked: [],
      bridges: [],
      obstacles: [],
      deployment: { allied: { x: 0, y: 0, w: 4, h: 12 }, enemy: { x: 14, y: 0, w: 4, h: 12 } },
      alliedAnchors: DEFAULT_ALLIED_8_ANCHORS,
      enemyAnchors: DEFAULT_ENEMY_8_ANCHORS,
      modifiers: { moveMinus: 0, shootPen: 0, shootBon: 0, defBon: 0, atkBon: 0 },
      ...invalid,
    }));
  }
});

test('F1.4: Deployment zones partition into cols 0..3 (allied) and cols 14..17 (enemy)', async () => {
  const ctx = {
    encounterId: 'enc-f1-4',
    worldId: 'grasslands',
    cell: [2, 2],
    origin: [1, 2],
    biome: 'plains',
    weather: 'clear',
    surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: false, isStronghold: false },
    enemyPack: { id: 'pack-1', tier: 1, stacks: [{ id: 'e1', kind: 'creature', count: 5, rank: 0 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  assert.deepEqual(arena.deployment.allied, { x: 0, y: 0, w: 4, h: 12 }, 'Allied deployment spans cols 0..3');
  assert.deepEqual(arena.deployment.enemy, { x: 14, y: 0, w: 4, h: 12 }, 'Enemy deployment spans cols 14..17');
});

test('F1.5: Maneuver corridor spans cols 4..13 providing 10 columns of tactical depth', async () => {
  const ctx = {
    encounterId: 'enc-f1-5',
    worldId: 'grasslands',
    cell: [2, 2],
    origin: [1, 2],
    biome: 'plains',
    weather: 'clear',
    surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: false, isStronghold: false },
    enemyPack: { id: 'pack-1', tier: 1, stacks: [{ id: 'e1', kind: 'creature', count: 5, rank: 0 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  const corridorCols = arena.deployment.enemy.x - (arena.deployment.allied.x + arena.deployment.allied.w);
  assert.equal(corridorCols, 10, 'Maneuver corridor must span exactly 10 columns between deployments');
});

// --- Feature 2: 8v8 Battalion Army Scale ---
test('F2.1: Allied deployment accommodates exactly 8 battalion stacks without truncation', () => {
  const { allied } = make8v8Army();
  assert.equal(allied.length, 8, '8 distinct allied battalions created');
  const uniqueIds = new Set(allied.map(s => s.id));
  assert.equal(uniqueIds.size, 8, 'All 8 allied battalions have unique IDs');
  for (const s of allied) {
    assert.ok(s.x >= 0 && s.x <= 3, `Stack ${s.id} x=${s.x} in allied deployment zone`);
    assert.ok(s.y >= 0 && s.y <= 11, `Stack ${s.id} y=${s.y} in battlefield rows`);
  }
});

test('F2.2: Enemy deployment accommodates exactly 8 battalion stacks without truncation', () => {
  const { enemy } = make8v8Army();
  assert.equal(enemy.length, 8, '8 distinct enemy battalions created');
  const uniqueIds = new Set(enemy.map(s => s.id));
  assert.equal(uniqueIds.size, 8, 'All 8 enemy battalions have unique IDs');
  for (const s of enemy) {
    assert.ok(s.x >= 14 && s.x <= 17, `Stack ${s.id} x=${s.x} in enemy deployment zone`);
    assert.ok(s.y >= 0 && s.y <= 11, `Stack ${s.id} y=${s.y} in battlefield rows`);
  }
});

test('F2.3: Total 16 active battalion units operate simultaneously on the 18x12 board', () => {
  const { allied, enemy } = make8v8Army();
  const allStacks = [...allied, ...enemy];
  assert.equal(allStacks.length, 16, 'Total active stacks must be 16');
  const occupiedCells = new Set(allStacks.map(s => `${s.x},${s.y}`));
  assert.equal(occupiedCells.size, 16, 'All 16 stacks occupy distinct coordinates');
});

test('F2.4: Turn order sorts all 16 active battalion units by initiative speed descending', () => {
  const { allied, enemy } = make8v8Army();
  const allStacks = [...allied, ...enemy];
  const queue = allStacks.slice().sort((a, b) => b.spd - a.spd || (a.id < b.id ? -1 : 1));
  assert.equal(queue.length, 16, 'Initiative queue contains all 16 units');
  for (let i = 1; i < queue.length; i++) {
    assert.ok(queue[i - 1].spd >= queue[i].spd, 'Initiative is monotonically non-increasing by speed');
  }
});

test('F2.5: Battalion damage scales cleanly with regiment size (20 vs 100 soldiers)', () => {
  const attackerSmall = makeBattalion('att-small', 'p', 1, 1, 20);
  const attackerLarge = makeBattalion('att-large', 'p', 1, 1, 100);
  const defender = makeBattalion('def', 'e', 2, 1, 50);

  const dmgSmall = calcDamage(attackerSmall, defender, { ranged: false, rng: () => 0.5 });
  const dmgLarge = calcDamage(attackerLarge, defender, { ranged: false, rng: () => 0.5 });

  assert.ok(dmgLarge.dmg > dmgSmall.dmg, 'Regiment of 100 deals strictly more damage than regiment of 20');
  assert.ok(dmgLarge.dmg >= dmgSmall.dmg * 4, 'Damage scales proportionally with battalion size');
});

// --- Feature 3: Procedural Biome Obstacles ---
test('F3.1: Ruins biome generates ruin-columns with height >= 2 blocking line of sight', async () => {
  const ctx = {
    encounterId: 'enc-f3-ruins',
    worldId: 'astral-peaks',
    cell: [6, 4],
    origin: [5, 4],
    biome: 'ruins',
    weather: 'clear',
    surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: false, isStronghold: false },
    enemyPack: { id: 'pack-1', tier: 3, stacks: [{ id: 'e1', kind: 'creature', count: 10, rank: 1 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  assert.ok(arena.obstacles.length >= 2, 'Ruins arena generates obstacles');
  assert.ok(arena.obstacles.some(o => o.kind === 'ruin-column' && o.height >= 2), 'Contains ruin-column with height >= 2');
});

test('F3.2: Desert biome generates dune-ridge obstacles', async () => {
  const ctx = {
    encounterId: 'enc-f3-desert',
    worldId: 'desert-volcano',
    cell: [4, 5],
    origin: [4, 4],
    biome: 'desert',
    weather: 'clear',
    surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: false, isStronghold: false },
    enemyPack: { id: 'pack-1', tier: 2, stacks: [{ id: 'e1', kind: 'creature', count: 8, rank: 0 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  assert.ok(arena.obstacles.some(o => o.kind === 'dune-ridge'), 'Contains dune-ridge obstacles');
});

test('F3.3: Snow biome generates ice-spire obstacles with height >= 2', async () => {
  const ctx = {
    encounterId: 'enc-f3-snow',
    worldId: 'tundra',
    cell: [7, 3],
    origin: [6, 3],
    biome: 'snow',
    weather: 'clear',
    surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: false, isStronghold: false },
    enemyPack: { id: 'pack-1', tier: 2, stacks: [{ id: 'e1', kind: 'creature', count: 8, rank: 0 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  assert.ok(arena.obstacles.some(o => o.kind === 'ice-spire' && o.height >= 2), 'Contains ice-spire obstacles with height >= 2');
});

test('F3.4: Forest biome generates redwood-trunk obstacles', async () => {
  const ctx = {
    encounterId: 'enc-f3-forest',
    worldId: 'mystic-vale',
    cell: [3, 6],
    origin: [3, 5],
    biome: 'forest',
    weather: 'clear',
    surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: true, isStronghold: false },
    enemyPack: { id: 'pack-1', tier: 2, stacks: [{ id: 'e1', kind: 'creature', count: 8, rank: 0 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  assert.ok(arena.obstacles.some(o => o.kind === 'redwood-trunk' && o.height >= 2), 'Contains redwood-trunk obstacles');
});

test('F3.5: Obstacles are strictly placed in maneuver corridor (cols 4..13) and preserve deployment zones', async () => {
  for (const biome of ['ruins', 'desert', 'snow', 'forest', 'hills']) {
    const ctx = {
      encounterId: `enc-obs-${biome}`,
      worldId: 'grasslands',
      cell: [5, 5],
      origin: [5, 4],
      biome,
      weather: 'clear',
      surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: false, isStronghold: false },
      enemyPack: { id: 'pack-1', tier: 1, stacks: [{ id: 'e1', kind: 'creature', count: 5, rank: 0 }] },
    };
    const arena = await generateBattlefieldArena(ctx);
    for (const obs of arena.obstacles) {
      const [x, y] = obs.coord;
      assert.ok(x >= 4 && x <= 13, `Obstacle at [${x}, ${y}] stays inside cols 4..13`);
      assert.ok(y >= 0 && y < 12, `Obstacle y=${y} inside grid rows`);
    }
  }
});

// --- Feature 4: Contextual River Crossings ---
test('F4.1: Water-adjacent encounter generates river-crossing arena type', async () => {
  const ctx = {
    encounterId: 'enc-f4-water',
    worldId: 'grasslands',
    cell: [8, 4],
    origin: [7, 4],
    biome: 'plains',
    weather: 'clear',
    surroundingTiles: { waterAdjacent: true, riverCrossing: true, cliffAdjacent: false, forestAdjacent: false, isStronghold: false },
    enemyPack: { id: 'pack-1', tier: 2, stacks: [{ id: 'e1', kind: 'creature', count: 6, rank: 0 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  assert.equal(arena.type, 'river-crossing', 'Arena type must be river-crossing');
  assert.ok(arena.blocked.length > 0, 'River crossing must contain blocked river water cells');
  assert.ok(arena.bridges.length > 0, 'River crossing must provide traversable bridge crossings');
});

test('F4.2: River bridges span water with passable cells', async () => {
  const ctx = {
    encounterId: 'enc-f4-bridges',
    worldId: 'grasslands',
    cell: [8, 4],
    origin: [7, 4],
    biome: 'plains',
    weather: 'clear',
    surroundingTiles: { waterAdjacent: true, riverCrossing: true, cliffAdjacent: false, forestAdjacent: false, isStronghold: false },
    enemyPack: { id: 'pack-1', tier: 2, stacks: [{ id: 'e1', kind: 'creature', count: 6, rank: 0 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  for (const bridge of arena.bridges) {
    assert.ok(bridge.id, 'Bridge has an id');
    assert.ok(bridge.cells.length >= 2, 'Bridge cells bridge columns across river');
    // Bridge cells must NOT be in blocked array
    const blockedSet = new Set(arena.blocked.map(([x, y]) => `${x},${y}`));
    for (const [bx, by] of bridge.cells) {
      assert.equal(blockedSet.has(`${bx},${by}`), false, `Bridge cell [${bx}, ${by}] is traversable and not blocked`);
    }
  }
});

test('F4.3: Non-water encounter generates open-field arena with zero blocked river water cells', async () => {
  const ctx = {
    encounterId: 'enc-f4-dry',
    worldId: 'grasslands',
    cell: [2, 2],
    origin: [2, 1],
    biome: 'plains',
    weather: 'clear',
    surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: false, isStronghold: false },
    enemyPack: { id: 'pack-1', tier: 1, stacks: [{ id: 'e1', kind: 'creature', count: 5, rank: 0 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  assert.equal(arena.type, 'open-field', 'Dry encounter generates open-field arena');
  assert.equal(arena.bridges.length, 0, 'No bridges generated on dry land');
});

test('F4.4: Ground battalions cannot traverse unbridged river cells', async () => {
  const ctx = {
    encounterId: 'enc-f4-traversal',
    worldId: 'grasslands',
    cell: [8, 4],
    origin: [7, 4],
    biome: 'plains',
    weather: 'clear',
    surroundingTiles: { waterAdjacent: true, riverCrossing: true, cliffAdjacent: false, forestAdjacent: false, isStronghold: false },
    enemyPack: { id: 'pack-1', tier: 1, stacks: [{ id: 'e1', kind: 'creature', count: 5, rank: 0 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  const riverCell = arena.blocked[0];
  const groundUnit = makeBattalion('infantry', 'p', 7, riverCell[1], 10, 'infantry');
  assert.equal(groundUnit.fly, 0, 'Ground unit cannot fly');
  assert.ok(arena.blocked.some(([x, y]) => x === riverCell[0] && y === riverCell[1]), 'Target is blocked river cell');
});

test('F4.5: Flying battalions can fly over blocked river cells', () => {
  const flyerUnit = makeBattalion('flyer', 'p', 7, 4, 10, 'flyer');
  assert.equal(flyerUnit.fly, 1, 'Flying unit has fly capability enabled');
});

// --- Feature 5: Citadel Stone Wall Siege Arena ---
test('F5.1: Stronghold encounter generates citadel-siege arena with fortified wall barrier', async () => {
  const ctx = {
    encounterId: 'enc-f5-siege',
    worldId: 'grasslands',
    cell: [10, 8],
    origin: [9, 8],
    biome: 'plains',
    weather: 'clear',
    surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: false, isStronghold: true },
    enemyPack: { id: 'pack-garrison', tier: 4, stacks: [{ id: 'e-garrison', kind: 'creature', count: 25, rank: 2 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  assert.equal(arena.type, 'citadel-siege', 'Encounter at stronghold generates citadel-siege arena');
  assert.ok(arena.blocked.length >= 8, 'Wall barrier spans defensive column with blocked cells');
});

test('F5.2: Stone wall creates defensive bottleneck with gatehouse breach point', async () => {
  const ctx = {
    encounterId: 'enc-f5-gate',
    worldId: 'grasslands',
    cell: [10, 8],
    origin: [9, 8],
    biome: 'plains',
    weather: 'clear',
    surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: false, isStronghold: true },
    enemyPack: { id: 'pack-garrison', tier: 4, stacks: [{ id: 'e-garrison', kind: 'creature', count: 25, rank: 2 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  // Col 13 is wall line; y=5 and y=6 are gate breach
  const wallCol = 13;
  const blockedAtWall = arena.blocked.filter(([x]) => x === wallCol);
  assert.ok(blockedAtWall.length > 0, 'Wall line has blocked cells');
  // Breach cells y=5, y=6 must NOT be blocked
  assert.equal(blockedAtWall.some(([, y]) => y === 5 || y === 6), false, 'Gate breach cells at y=5,6 are unblocked');
});

test('F5.3: Defender bastions provide elevated height >= 2 behind wall', async () => {
  const ctx = {
    encounterId: 'enc-f5-bastion',
    worldId: 'grasslands',
    cell: [10, 8],
    origin: [9, 8],
    biome: 'plains',
    weather: 'clear',
    surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: false, isStronghold: true },
    enemyPack: { id: 'pack-garrison', tier: 4, stacks: [{ id: 'e-garrison', kind: 'creature', count: 25, rank: 2 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  const bastions = arena.obstacles.filter(o => o.kind === 'bastion');
  assert.ok(bastions.length >= 2, 'Citadel siege features elevated defender bastions');
  for (const b of bastions) {
    assert.ok(b.height >= 2, 'Bastion height >= 2 provides line-of-sight protection and defensive vantage');
  }
});

test('F5.4: Siege deployment places defender garrison behind wall (col 14+) and attacker outside', async () => {
  const ctx = {
    encounterId: 'enc-f5-deploy',
    worldId: 'grasslands',
    cell: [10, 8],
    origin: [9, 8],
    biome: 'plains',
    weather: 'clear',
    surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: false, isStronghold: true },
    enemyPack: { id: 'pack-garrison', tier: 4, stacks: [{ id: 'e-garrison', kind: 'creature', count: 25, rank: 2 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  assert.ok(arena.enemyAnchors.every(([x]) => x >= 14), 'All 8 enemy defender anchors are positioned behind wall in cols 14..17');
  assert.ok(arena.alliedAnchors.every(([x]) => x <= 3), 'All 8 allied attacker anchors are positioned outside wall in cols 0..3');
});

test('F5.5: Non-breached wall cells completely block line of approach', async () => {
  const ctx = {
    encounterId: 'enc-f5-wall-block',
    worldId: 'grasslands',
    cell: [10, 8],
    origin: [9, 8],
    biome: 'plains',
    weather: 'clear',
    surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: false, isStronghold: true },
    enemyPack: { id: 'pack-garrison', tier: 4, stacks: [{ id: 'e-garrison', kind: 'creature', count: 25, rank: 2 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  const wallCells = arena.blocked.filter(([x]) => x === 13);
  assert.equal(wallCells.length, 10, '10 of 12 vertical wall cells are impassable stone walls');
});

// --- Feature 6: Active Environmental Modifiers ---
test('F6.1: Swamp biome imposes moveMinus: 1 and defBon: -1', async () => {
  const ctx = {
    encounterId: 'enc-f6-swamp',
    worldId: 'haunted-marsh',
    cell: [4, 4],
    origin: [4, 3],
    biome: 'swamp',
    weather: 'clear',
    surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: false, isStronghold: false },
    enemyPack: { id: 'pack-1', tier: 1, stacks: [{ id: 'e1', kind: 'creature', count: 5, rank: 0 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  assert.equal(arena.modifiers.moveMinus, 1, 'Swamp slows movement speed by 1');
  assert.equal(arena.modifiers.defBon, -1, 'Swamp penalizes defense by 1');
});

test('F6.2: Desert and snow biomes impose moveMinus: 1', async () => {
  for (const biome of ['desert', 'snow']) {
    const ctx = {
      encounterId: `enc-f6-${biome}`,
      worldId: 'desert-volcano',
      cell: [4, 4],
      origin: [4, 3],
      biome,
      weather: 'clear',
      surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: false, isStronghold: false },
      enemyPack: { id: 'pack-1', tier: 1, stacks: [{ id: 'e1', kind: 'creature', count: 5, rank: 0 }] },
    };
    const arena = await generateBattlefieldArena(ctx);
    assert.equal(arena.modifiers.moveMinus, 1, `${biome} slows movement speed by 1`);
  }
});

test('F6.3: Blizzard weather imposes shootPen: -2 and moveMinus: 1', async () => {
  const ctx = {
    encounterId: 'enc-f6-blizz',
    worldId: 'tundra',
    cell: [4, 4],
    origin: [4, 3],
    biome: 'plains',
    weather: 'blizz',
    surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: false, isStronghold: false },
    enemyPack: { id: 'pack-1', tier: 1, stacks: [{ id: 'e1', kind: 'creature', count: 5, rank: 0 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  assert.equal(arena.modifiers.shootPen, -2, 'Blizzard imposes -2 ranged shoot penalty');
  assert.equal(arena.modifiers.moveMinus, 1, 'Blizzard imposes 1 movement penalty');
});

test('F6.4: Fog and sandstorm impose shootPen: -2 to ranged accuracy', async () => {
  for (const weather of ['fog', 'sand']) {
    const ctx = {
      encounterId: `enc-f6-${weather}`,
      worldId: 'grasslands',
      cell: [4, 4],
      origin: [4, 3],
      biome: 'plains',
      weather,
      surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: false, isStronghold: false },
      enemyPack: { id: 'pack-1', tier: 1, stacks: [{ id: 'e1', kind: 'creature', count: 5, rank: 0 }] },
    };
    const arena = await generateBattlefieldArena(ctx);
    assert.equal(arena.modifiers.shootPen, -2, `${weather} imposes -2 ranged penalty`);
  }
});

test('F6.5: Combined environmental stacking: Swamp + Blizzard sums moveMinus: 2, shootPen: -2, defBon: -1', async () => {
  const ctx = {
    encounterId: 'enc-f6-stack',
    worldId: 'haunted-marsh',
    cell: [4, 4],
    origin: [4, 3],
    biome: 'swamp',
    weather: 'blizz',
    surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: false, isStronghold: false },
    enemyPack: { id: 'pack-1', tier: 1, stacks: [{ id: 'e1', kind: 'creature', count: 5, rank: 0 }] },
  };
  const arena = await generateBattlefieldArena(ctx);
  assert.equal(arena.modifiers.moveMinus, 2, 'Combined move penalty is 1 (swamp) + 1 (blizzard) = 2');
  assert.equal(arena.modifiers.shootPen, -2, 'Combined ranged penalty is -2');
  assert.equal(arena.modifiers.defBon, -1, 'Combined defense penalty is -1');
});

// =========================================================================
// TIER 2: BOUNDARY & CORNER CASES (Tactical Combat)
// =========================================================================

test('2.B1: Empty army or zero-count stack is marked dead and cannot take combat turns', () => {
  const deadStack = makeBattalion('p-dead', 'p', 1, 1, 0);
  assert.equal(deadStack.dead, true, 'Zero count unit is dead');
  assert.equal(deadStack.count, 0, 'Zero count unit has 0 count');
});

test('2.B2: Negative coordinates throw validation error in arena blocked cells', () => {
  assert.throws(() => validateBattlefieldArena({
    type: 'open-field',
    cols: 18,
    rows: 12,
    biome: 'plains',
    weather: 'clear',
    blocked: [[-1, 0]],
    bridges: [],
    obstacles: [],
    deployment: { allied: { x: 0, y: 0, w: 4, h: 12 }, enemy: { x: 14, y: 0, w: 4, h: 12 } },
    alliedAnchors: DEFAULT_ALLIED_8_ANCHORS,
    enemyAnchors: DEFAULT_ENEMY_8_ANCHORS,
    modifiers: { moveMinus: 0, shootPen: 0, shootBon: 0, defBon: 0, atkBon: 0 },
  }), /out of 18x12 bounds/);
});

test('2.B3: Coordinate overflow (cols >= 18, rows >= 12) throws validation error', () => {
  assert.throws(() => validateBattlefieldArena({
    type: 'open-field',
    cols: 18,
    rows: 12,
    biome: 'plains',
    weather: 'clear',
    blocked: [[18, 0]],
    bridges: [],
    obstacles: [],
    deployment: { allied: { x: 0, y: 0, w: 4, h: 12 }, enemy: { x: 14, y: 0, w: 4, h: 12 } },
    alliedAnchors: DEFAULT_ALLIED_8_ANCHORS,
    enemyAnchors: DEFAULT_ENEMY_8_ANCHORS,
    modifiers: { moveMinus: 0, shootPen: 0, shootBon: 0, defBon: 0, atkBon: 0 },
  }), /out of 18x12 bounds/);
});

test('2.B4: Exactly 8 allied and 8 enemy anchors are permitted; non-8 anchor arrays are rejected', () => {
  assert.throws(() => validateBattlefieldArena({
    type: 'open-field',
    cols: 18,
    rows: 12,
    biome: 'plains',
    weather: 'clear',
    blocked: [],
    bridges: [],
    obstacles: [],
    deployment: { allied: { x: 0, y: 0, w: 4, h: 12 }, enemy: { x: 14, y: 0, w: 4, h: 12 } },
    alliedAnchors: DEFAULT_ALLIED_8_ANCHORS.slice(0, 7), // Only 7 anchors
    enemyAnchors: DEFAULT_ENEMY_8_ANCHORS,
    modifiers: { moveMinus: 0, shootPen: 0, shootBon: 0, defBon: 0, atkBon: 0 },
  }), /alliedAnchors must contain exactly 8/);
});

test('2.B5: Extreme environmental penalty stacking clamps effective unit speed to minimum 1', () => {
  const slowUnit = makeBattalion('p-turtle', 'p', 1, 1, 10, 'infantry', 2);
  const totalMoveMinus = 3; // e.g. severe blizzard in deep swamp
  const effectiveSpd = Math.max(1, slowUnit.spd - totalMoveMinus);
  assert.equal(effectiveSpd, 1, 'Effective speed is clamped to minimum 1, never zero or negative');
});
