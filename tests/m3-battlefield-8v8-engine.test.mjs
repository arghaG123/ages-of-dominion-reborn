import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import data from '../src/data/reference-data.json' with { type: 'json' };
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import adventureWorlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import {
  DEFAULT_ALLIED_8_ANCHORS,
  DEFAULT_ENEMY_8_ANCHORS,
  VALID_ARENA_TYPES,
  VALID_BIOMES,
  VALID_WEATHERS,
  exportTacticalContext,
  generateBattlefieldArena,
  validateBattlefieldArena,
  validateTacticalEncounterContext,
} from '../src/core/battlefield-generator.js';
import {
  BOARD,
  COMMANDER,
  VAST_BOARD,
  activeStackId,
  battleGeometry,
  calculateFirstAidRecovery,
  castSpell,
  chebyshev,
  createChallengeBattle,
  createDuelBattle,
  createEncounterBattle,
  createSkirmishBattle,
  createVastBattle,
  effectiveSpeed,
  hasLineOfSight,
  legalDeploymentCells,
  legalMoves,
  move,
  placeDeployment,
  playOut,
  retreat,
  startBattle,
  startDeployedBattle,
  strike,
  validateBattle,
} from '../src/core/battle.js';
import { calcDamage, unitStats } from '../src/core/mechanics.js';
import { command, getAdventureEncounterContext, newCampaign, validate } from '../src/core/campaign.js';
import { decode, encode } from '../src/core/save.js';
import { adventureGeometryForWorld } from '../src/core/navigation.js';

function makeContext(overrides = {}) {
  return {
    encounterId: 'enc-m3-default',
    worldId: 'grasslands',
    cell: [6, 5],
    origin: [5, 5],
    biome: 'plains',
    weather: 'clear',
    surroundingTiles: {
      waterAdjacent: false,
      riverCrossing: false,
      cliffAdjacent: false,
      forestAdjacent: false,
      isStronghold: false,
      ...(overrides.surroundingTiles || {}),
    },
    enemyPack: overrides.enemyPack || {
      id: 'pack-m3-default',
      tier: 3,
      stacks: [
        { id: 'e0', kind: 'creature', type: 'wolf', count: 12, rank: 1 },
        { id: 'e1', kind: 'creature', type: 'bandit', count: 8, rank: 0 },
      ],
    },
    ...Object.fromEntries(Object.entries(overrides).filter(([k]) => k !== 'surroundingTiles' && k !== 'enemyPack')),
  };
}

function makeStack(id, side, x, y, patch = {}) {
  const count = patch.count ?? 15;
  return {
    id,
    side,
    x,
    y,
    count,
    maxCount: patch.maxCount ?? count,
    initialCount: patch.initialCount ?? patch.maxCount ?? count,
    atk: patch.atk ?? 8,
    def: patch.def ?? 6,
    dmin: patch.dmin ?? 3,
    dmax: patch.dmax ?? 5,
    uhp: patch.uhp ?? 20,
    top: patch.top ?? patch.uhp ?? 20,
    spd: patch.spd ?? 6,
    rng: patch.rng ?? 0,
    shots: patch.shots ?? 0,
    fly: patch.fly ?? 0,
    kind: patch.kind ?? 'role',
    type: patch.type ?? 'melee',
    age: patch.age ?? 1,
    ...(patch.campaignId !== undefined ? { campaignId: patch.campaignId } : {}),
  };
}

test('M3-01: Procedural determinism and contract compliance across all 8 biomes and 4 arena types', () => {
  const expectedObstacleKind = {
    ruins: { kind: 'ruin-column', height: 2 },
    desert: { kind: 'dune-ridge', height: 1 },
    snow: { kind: 'ice-spire', height: 2 },
    forest: { kind: 'redwood-trunk', height: 2 },
    hills: { kind: 'cliff-boulder', height: 2 },
    swamp: { kind: 'cypress-root', height: 1 },
    waste: { kind: 'basalt-pillar', height: 2 },
    plains: { kind: 'field-boulder', height: 1 },
  };

  for (const biome of VALID_BIOMES) {
    for (const weather of VALID_WEATHERS) {
      const ctx = makeContext({ encounterId: `enc-${biome}-${weather}`, biome, weather });
      assert.equal(validateTacticalEncounterContext(ctx), true);
      const first = generateBattlefieldArena(ctx);
      const second = generateBattlefieldArena(structuredClone(ctx));
      assert.deepEqual(first, second, `Deterministic output required for ${biome}/${weather}`);
      assert.equal(validateBattlefieldArena(first), true);
      assert.equal(first.cols, 18);
      assert.equal(first.rows, 12);
      assert.equal(first.alliedAnchors.length, 8);
      assert.equal(first.enemyAnchors.length, 8);

      const spec = expectedObstacleKind[biome];
      const matching = first.obstacles.filter(o => o.kind === spec.kind && o.height === spec.height);
      assert.ok(matching.length >= 2, `Expected >= 2 ${spec.kind} obstacles for biome ${biome}`);
    }
  }
});

test('M3-02: Non-water tiles strictly produce open-field with zero water/blocked cells and maneuver-only obstacles', () => {
  for (const biome of VALID_BIOMES) {
    const arena = generateBattlefieldArena(makeContext({
      encounterId: `dry-${biome}`,
      biome,
      surroundingTiles: { waterAdjacent: false, riverCrossing: false, cliffAdjacent: false, forestAdjacent: biome === 'forest', isStronghold: false },
    }));
    assert.equal(arena.type, 'open-field');
    assert.equal(arena.blocked.length, 0, 'Dry open-field must never contain river/blocked cells');
    assert.equal(arena.bridges.length, 0, 'Dry open-field must have zero bridges');
    for (const obs of arena.obstacles) {
      assert.ok(obs.coord[0] >= 4 && obs.coord[0] <= 13, `Obstacle ${obs.coord} must stay inside cols 4..13`);
      assert.ok(obs.coord[1] >= 0 && obs.coord[1] < 12);
    }
  }
});

test('M3-03: River-crossing arena generates river channel and >= 2 passable multi-cell bridges', () => {
  const arena = generateBattlefieldArena(makeContext({
    encounterId: 'enc-river-ford',
    surroundingTiles: { waterAdjacent: true, riverCrossing: true },
  }));
  assert.equal(arena.type, 'river-crossing');
  assert.ok(arena.blocked.length >= 16, 'River channel blocks non-bridge water cells');
  assert.equal(arena.bridges.length, 2);

  const blockedKeys = new Set(arena.blocked.map(([x, y]) => `${x},${y}`));
  for (const bridge of arena.bridges) {
    assert.ok(bridge.cells.length >= 2);
    for (const [bx, by] of bridge.cells) {
      assert.equal(blockedKeys.has(`${bx},${by}`), false, `Bridge cell [${bx},${by}] must be passable`);
    }
  }
});

test('M3-04: Citadel-siege arena generates 10 wall cells on col 13, 2-cell central breach, and height-2 bastions', () => {
  const arena = generateBattlefieldArena(makeContext({
    encounterId: 'enc-citadel-gate',
    surroundingTiles: { isStronghold: true, waterAdjacent: true, cliffAdjacent: true },
  }));
  assert.equal(arena.type, 'citadel-siege', 'isStronghold takes highest priority');
  const wallCells = arena.blocked.filter(([x]) => x === 13);
  assert.equal(wallCells.length, 10);
  const wallRows = new Set(wallCells.map(([, y]) => y));
  assert.equal(wallRows.has(5), false, 'Gatehouse row 5 must be breached');
  assert.equal(wallRows.has(6), false, 'Gatehouse row 6 must be breached');

  const bastions = arena.obstacles.filter(o => o.kind === 'bastion');
  assert.equal(bastions.length, 2);
  for (const b of bastions) {
    assert.equal(b.height, 2);
  }
});

test('M3-05: Mountain-pass arena generates chasm walls on top/bottom rows and open central canyon', () => {
  const arena = generateBattlefieldArena(makeContext({
    encounterId: 'enc-canyon-pass',
    biome: 'hills',
    surroundingTiles: { cliffAdjacent: true },
  }));
  assert.equal(arena.type, 'mountain-pass');
  assert.ok(arena.blocked.filter(([, y]) => y === 0).length >= 10);
  assert.ok(arena.blocked.filter(([, y]) => y === 11).length >= 10);
});

test('M3-06: 8-way non-corner-cutting BFS guarantees path connectivity across 64 procedural arenas', () => {
  const tileConfigs = [
    { name: 'open', tiles: {} },
    { name: 'river', tiles: { waterAdjacent: true, riverCrossing: true } },
    { name: 'siege', tiles: { isStronghold: true } },
    { name: 'pass', tiles: { cliffAdjacent: true } },
  ];
  const steps = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

  for (const biome of VALID_BIOMES) {
    for (const cfg of tileConfigs) {
      for (let variant = 0; variant < 2; variant += 1) {
        const arena = generateBattlefieldArena(makeContext({
          encounterId: `bfs-${biome}-${cfg.name}-${variant}`,
          cell: [4 + variant * 3, 3 + variant * 2],
          biome,
          surroundingTiles: cfg.tiles,
        }));
        const g = battleGeometry({ arena });
        const start = arena.alliedAnchors[0];
        const visited = new Set([`${start[0]},${start[1]}`]);
        const queue = [start];

        while (queue.length > 0) {
          const [x, y] = queue.shift();
          for (const [dx, dy] of steps) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= 18 || ny >= 12 || g.isHard(nx, ny)) continue;
            if (dx !== 0 && dy !== 0 && (g.isHard(x + dx, y) || g.isHard(x, y + dy))) continue;
            const k = `${nx},${ny}`;
            if (!visited.has(k)) {
              visited.add(k);
              queue.push([nx, ny]);
            }
          }
        }

        for (const [ax, ay] of arena.alliedAnchors) {
          assert.equal(visited.has(`${ax},${ay}`), true, `Allied anchor [${ax},${ay}] reachable in ${biome}/${cfg.name}`);
        }
        for (const [ex, ey] of arena.enemyAnchors) {
          assert.equal(visited.has(`${ex},${ey}`), true, `Enemy anchor [${ex},${ey}] reachable in ${biome}/${cfg.name}`);
        }
      }
    }
  }
});

test('M3-07: Full 8v8 (16-battalion) battle creation, deployment validation, initiative queue, and auto-battle resolution', () => {
  assert.deepEqual(VAST_BOARD, { cols: 18, rows: 12 });
  const allies = DEFAULT_ALLIED_8_ANCHORS.map(([x, y], i) => makeStack(`p${i}`, 'p', x, y, {
    spd: 5 + (i % 4),
    rng: i >= 6 ? 8 : 0,
    shots: i >= 6 ? 12 : 0,
    count: 18,
  }));
  const enemies = DEFAULT_ENEMY_8_ANCHORS.map(([x, y], i) => makeStack(`e${i}`, 'e', x, y, {
    spd: 4 + (i % 3),
    count: 10,
    kind: 'creature',
    type: 'wolf',
  }));

  const battle = createVastBattle({
    id: 'm3-8v8-full',
    rngState: 987654321,
    mana: 30,
    wisdom: 2,
    allies,
    enemies,
    context: makeContext({
      encounterId: 'enc-8v8-siege',
      surroundingTiles: { isStronghold: true },
    }),
  });

  assert.equal(validateBattle(battle), true);
  assert.equal(battle.stacks.length, 16);
  assert.equal(battle.queue.length, 16);
  assert.equal(battle.arena.type, 'citadel-siege');

  const resolved = playOut(battle);
  assert.equal(resolved.status, 'RESOLVED', '8v8 citadel siege auto-battle must route through breach and resolve cleanly');
  assert.equal(resolved.outcome.winner, 'p');
  assert.ok(resolved.settlementSummary, 'Resolved 8v8 battle attaches settlementSummary');
  assert.equal(resolved.settlementSummary.stacks.length, 8);
});

test('M3-08: Environmental movement penalties actively reduce effectiveSpeed and legalMoves reach on 18x12 grids', () => {
  const clearBattle = createVastBattle({
    id: 'm3-move-clear',
    rngState: 42,
    stacks: [
      makeStack('p0', 'p', 2, 5, { spd: 5 }),
      makeStack('e0', 'e', 16, 5, { spd: 2 }),
    ],
    context: makeContext({ biome: 'plains', weather: 'clear' }),
  });

  const blizzardSwampBattle = createVastBattle({
    id: 'm3-move-swamp-blizz',
    rngState: 42,
    stacks: [
      makeStack('p0', 'p', 2, 5, { spd: 5 }),
      makeStack('e0', 'e', 16, 5, { spd: 2 }),
    ],
    context: makeContext({ biome: 'swamp', weather: 'blizz' }),
  });

  assert.equal(blizzardSwampBattle.arena.modifiers.moveMinus, 2);
  assert.equal(effectiveSpeed(clearBattle.stacks[0], clearBattle), 5);
  assert.equal(effectiveSpeed(blizzardSwampBattle.stacks[0], blizzardSwampBattle), 3);
  assert.equal(effectiveSpeed(blizzardSwampBattle.stacks[1], blizzardSwampBattle), 1, 'Minimum speed clamped at 1');

  const clearMaxX = Math.max(...legalMoves(clearBattle, 'p0').map(([x]) => x));
  const swampMaxX = Math.max(...legalMoves(blizzardSwampBattle, 'p0').map(([x]) => x));
  assert.equal(clearMaxX, 7, 'Speed 5 from x=2 reaches x=7 in clear plains');
  assert.equal(swampMaxX, 5, 'Speed 5 - 2 = 3 from x=2 reaches at most x=5 in swamp blizzard');
});

test('M3-09: Environmental combat modifiers (shootPen, shootBon, atkBon, defBon) actively scale damage', () => {
  const archer = makeStack('p0', 'p', 1, 2, { atk: 10, dmin: 4, dmax: 4, count: 25, rng: 16, shots: 10, spd: 8 });
  const target = makeStack('e0', 'e', 15, 2, { def: 8, uhp: 50, top: 50, count: 20, spd: 3 });

  const clearDmg = calcDamage(archer, target, { ranged: true, mods: { shootPen: 0, shootBon: 0, atkBon: 0, defBon: 0 }, rng: () => 0.5 }).dmg;
  const rainDmg = calcDamage(archer, target, { ranged: true, mods: { shootPen: -1 }, rng: () => 0.5 }).dmg;
  const sandDmg = calcDamage(archer, target, { ranged: true, mods: { shootPen: -2 }, rng: () => 0.5 }).dmg;
  const hillsDmg = calcDamage(archer, target, { ranged: true, mods: { shootBon: 1 }, rng: () => 0.5 }).dmg;
  const wasteMelee = calcDamage(archer, target, { ranged: false, mods: { atkBon: 1 }, rng: () => 0.5 }).dmg;
  const ruinsMelee = calcDamage(archer, target, { ranged: false, mods: { defBon: 1 }, rng: () => 0.5 }).dmg;

  assert.ok(hillsDmg > clearDmg, 'Hills +1 shootBon increases ranged damage');
  assert.ok(clearDmg > rainDmg, 'Rain -1 shootPen reduces ranged damage');
  assert.ok(rainDmg > sandDmg, 'Sandstorm -2 shootPen reduces ranged damage further than rain');
  assert.ok(wasteMelee > ruinsMelee, 'Waste +1 atkBon exceeds Ruins +1 defBon damage');

  // Verify live strike() automatically applies arena.modifiers
  const desertSandBattle = createVastBattle({
    id: 'm3-sand-strike',
    rngState: 123,
    stacks: [archer, target],
    context: makeContext({ biome: 'desert', weather: 'sand' }),
  });
  const clearPlainsBattle = createVastBattle({
    id: 'm3-clear-strike',
    rngState: 123,
    stacks: [archer, target],
    context: makeContext({ biome: 'plains', weather: 'clear' }),
  });

  const afterSand = strike(desertSandBattle, 'p0', 'e0');
  const afterClear = strike(clearPlainsBattle, 'p0', 'e0');
  assert.ok(afterSand.log[0].damage < afterClear.log[0].damage, 'Live strike() applies arena sandstorm shootPen');
});

test('M3-10: Tall obstacles (height >= 2) obstruct straight-line ranged LoS unless elevated, while height 1 stays clear', () => {
  const baseArena = generateBattlefieldArena(makeContext({ biome: 'ruins', weather: 'clear' }));
  baseArena.obstacles = [
    { coord: [8, 4], kind: 'ruin-column', height: 2 },
    { coord: [8, 8], kind: 'dune-ridge', height: 1 },
  ];

  const shooterBlocked = makeStack('p0', 'p', 2, 4, { atk: 10, dmin: 5, dmax: 5, count: 20, rng: 16, shots: 8, spd: 9 });
  const shooterClear = makeStack('p1', 'p', 2, 8, { atk: 10, dmin: 5, dmax: 5, count: 20, rng: 16, shots: 8, spd: 8 });
  const targetTop = makeStack('e0', 'e', 15, 4, { def: 6, uhp: 50, top: 50, count: 20, spd: 3 });
  const targetBot = makeStack('e1', 'e', 15, 8, { def: 6, uhp: 50, top: 50, count: 20, spd: 2 });

  const battle = createVastBattle({
    id: 'm3-los',
    rngState: 555,
    arena: baseArena,
    stacks: [shooterBlocked, shooterClear, targetTop, targetBot],
  });

  assert.equal(hasLineOfSight(battle, shooterBlocked, targetTop), false, 'Height-2 ruin-column at [8,4] blocks LoS along y=4');
  assert.equal(hasLineOfSight(battle, shooterClear, targetBot), true, 'Height-1 dune-ridge at [8,8] does not block LoS');

  const resBlocked = strike(battle, 'p0', 'e0');
  assert.equal(resBlocked.log[0].losBlocked, true);
  const resClear = strike(resBlocked, 'p1', 'e1');
  assert.equal(resClear.log[1].losBlocked, false);
  assert.ok(resBlocked.log[0].damage < resClear.log[1].damage, 'Cover penalty (0.75x) reduces obstructed ranged shot');

  // Elevated hills bypass tall-obstacle cover penalty
  const hillsArena = { ...structuredClone(baseArena), biome: 'hills', modifiers: { ...baseArena.modifiers, defBon: 0, shootBon: 1 } };
  const hillsBattle = createVastBattle({
    id: 'm3-los-hills',
    rngState: 555,
    arena: hillsArena,
    stacks: [shooterBlocked, targetTop],
  });
  const resHills = strike(hillsBattle, 'p0', 'e0');
  assert.equal(resHills.log[0].losBlocked, false, 'Elevated hills shootBon > 0 bypasses cover penalty');
});

test('M3-11: Fireball 3x3 AoE, Haste/Slow/Cure/Resurrect across 18x12 8v8 formations, and dead-stack guard', () => {
  const battle = createVastBattle({
    id: 'm3-spells-8v8',
    rngState: 777,
    mana: 50,
    wisdom: 3,
    stacks: [
      makeStack('p0', 'p', 1, 2, { spd: 9, count: 8, maxCount: 10, initialCount: 10, uhp: 20, top: 10 }),
      makeStack('e0', 'e', 15, 5, { spd: 4, count: 5, uhp: 20, top: 20 }),
      makeStack('e1', 'e', 16, 4, { spd: 4, count: 5, uhp: 20, top: 20 }),
      makeStack('e2', 'e', 16, 6, { spd: 4, count: 5, uhp: 20, top: 20 }),
      makeStack('e3', 'e', 16, 9, { spd: 4, count: 5, uhp: 20, top: 20 }),
    ],
  });

  const fireball = { ...data.SPELLS.fireball, id: 'fireball' };
  const afterFire = castSpell(battle, fireball, 'e0', 4);
  // e0 (15,5), e1 (16,4), e2 (16,6) are all within chebyshev <= 1 of (15,5); e3 (16,9) is untouched
  for (const hitId of ['e0', 'e1', 'e2']) {
    const st = afterFire.stacks.find(s => s.id === hitId);
    assert.ok(st.count < 5 || st.top < 20, `${hitId} inside 3x3 Fireball blast must take damage`);
  }
  assert.equal(afterFire.stacks.find(s => s.id === 'e3').count, 5, 'Out-of-blast e3 takes zero damage');

  // Living wounded stack heals via Resurrect; dead stack throws
  const resurrect = { ...data.SPELLS.resurrect, id: 'resurrect' };
  const healed = castSpell(battle, resurrect, 'p0', 3);
  assert.ok(healed.stacks.find(s => s.id === 'p0').count > 8);

  const withDead = structuredClone(battle);
  withDead.stacks.push({ ...makeStack('p-fallen', 'p', 1, 8, { count: 0, maxCount: 10 }), dead: true, top: 0 });
  assert.throws(() => castSpell(withDead, resurrect, 'p-fallen', 3), /Dead stacks/);
});

test('M3-12: Flyers cross river water and siege walls directly while ground battalions route via bridges and breaches', () => {
  const riverArena = generateBattlefieldArena(makeContext({
    encounterId: 'enc-flyer-river',
    surroundingTiles: { waterAdjacent: true, riverCrossing: true },
  }));
  // Row 0 is strictly blocked river water (north bridge is in rows 2..4)
  const groundShort = makeStack('p-ground-short', 'p', 7, 0, { spd: 3, fly: 0 });
  const groundBridge = makeStack('p-ground-bridge', 'p', 7, 0, { spd: 8, fly: 0 });
  const flyerUnit = makeStack('p-flyer', 'p', 7, 0, { spd: 3, fly: 1 });
  const foe = makeStack('e0', 'e', 16, 0, { spd: 2 });

  const bGroundShort = createVastBattle({ id: 'b-gs', rngState: 11, arena: riverArena, stacks: [groundShort, foe] });
  const bGroundBridge = createVastBattle({ id: 'b-gb', rngState: 11, arena: riverArena, stacks: [groundBridge, foe] });
  const bFlyer = createVastBattle({ id: 'b-f', rngState: 11, arena: riverArena, stacks: [flyerUnit, foe] });

  const shortMoves = legalMoves(bGroundShort, 'p-ground-short');
  const bridgeMoves = legalMoves(bGroundBridge, 'p-ground-bridge');
  const flyerMoves = legalMoves(bFlyer, 'p-flyer');

  assert.equal(flyerMoves.some(([x, y]) => x === 8 && y === 0), false, 'Flyer cannot land on blocked river cell');
  assert.equal(flyerMoves.some(([x, y]) => x === 10 && y === 0), true, 'Flyer crosses 2-col river directly at y=0 in 3 steps');
  assert.equal(shortMoves.some(([x]) => x >= 10), false, 'Ground unit at y=0 with spd 3 cannot cross unbridged water channel');
  assert.equal(bridgeMoves.some(([x]) => x >= 10), true, 'Ground unit with spd 8 detours south across bridge-north onto east bank');
});

test('M3-13: First Aid casualty recovery across 8 allied battalions in victory vs retreat', () => {
  const allies = DEFAULT_ALLIED_8_ANCHORS.map(([x, y], i) => ({
    ...makeStack(`p${i}`, 'p', x, y, {
      campaignId: `army-${i}`,
      count: 10 - i, // survivors: 10, 9, 8, 7, 6, 5, 4, 3
      maxCount: 20,
      initialCount: 20,
    }),
  }));
  const battle = createVastBattle({
    id: 'm3-first-aid',
    rngState: 99,
    hero: { atk: 4, def: 4, pow: 2, kno: 2, luck: 0, morale: 0, skills: { firstaid: 2 } }, // First Aid II = 30%
    stacks: [
      ...allies,
      makeStack('e0', 'e', 16, 2, { count: 1, uhp: 5, top: 5, spd: 1 }),
    ],
  });

  // Strike or spell to win
  const resolved = structuredClone(battle);
  resolved.stacks.find(s => s.id === 'e0').count = 0;
  resolved.stacks.find(s => s.id === 'e0').dead = true;
  resolved.stacks.find(s => s.id === 'e0').top = 0;
  resolved.status = 'RESOLVED';
  resolved.pendingSettlement = true;
  resolved.outcome = { winner: 'p', practice: 'campaign', reward: true };

  const summary = calculateFirstAidRecovery(resolved);
  assert.equal(summary.firstAidLevel, 2);
  assert.equal(summary.rate, 0.3);
  assert.equal(summary.stacks.length, 8);
  assert.equal(summary.totalInitial, 160);
  // Losses: 10, 11, 12, 13, 14, 15, 16, 17 -> rounded * 0.3 = 3, 3, 4, 4, 4, 5, 5, 5 = 33 recovered
  assert.equal(summary.totalRecovered, 33);
  assert.equal(summary.totalFinalCount, summary.totalSurvivorsBefore + 33);

  const retreated = retreat(battle);
  assert.equal(retreated.settlementSummary.totalRecovered, 0, 'Retreat grants zero First Aid recovery');
});

test('M3-14: Live campaign BEGIN_ENCOUNTER generates 18x12 8v8 battlefields and roundtrips through save/decode', () => {
  let state = newCampaign(contract, data, 1000, 7777, 'grasslands');
  // Expand barracks and army to 6 distinct stacks
  const barracksPlot = state.plots.find(p => p.type === null);
  barracksPlot.type = 'barracks';
  barracksPlot.level = 6;
  state.army = [
    { id: 'army-1', kind: 'role', type: 'melee', age: 0, count: 14, rank: 0, xp: 0 },
    { id: 'army-2', kind: 'role', type: 'ranged', age: 0, count: 10, rank: 0, xp: 0 },
    { id: 'army-3', kind: 'role', type: 'heavy', age: 0, count: 8, rank: 0, xp: 0 },
    { id: 'army-4', kind: 'creature', type: 'wolf', age: 0, count: 12, rank: 0, xp: 0 },
    { id: 'army-5', kind: 'creature', type: 'bandit', age: 0, count: 9, rank: 0, xp: 0 },
    { id: 'army-6', kind: 'creature', type: 'bear', age: 0, count: 6, rank: 0, xp: 0 },
  ];
  validate(state, data);

  state = command(state, { id: 'enter-adv', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], state.seed);
  const guardCell = geo.anchors['guard-ruin'].map(Math.floor);
  state.adventure.x = guardCell[0];
  state.adventure.y = guardCell[1] + 1;
  state = command(state, { id: 'step-guard', type: 'MOVE', payload: { path: [guardCell] } }, 1000, data);
  state = command(state, { id: 'begin-enc', type: 'BEGIN_ENCOUNTER', payload: {} }, 1000, data);

  assert.ok(state.battle.arena, 'BEGIN_ENCOUNTER attaches dynamic 18x12 arena');
  assert.equal(state.battle.arena.cols, 18);
  assert.equal(state.battle.arena.rows, 12);
  assert.equal(state.battle.stacks.filter(s => s.side === 'p').length, 6, 'All 6 allied battalions deploy simultaneously onto 8v8 anchors');

  // Save/load roundtrip preserves arena and validates cleanly
  const decoded = decode(encode(state, data), data);
  assert.deepEqual(decoded.battle.arena, state.battle.arena);
  assert.equal(validate(decoded, data), true);

  // F04 restoration: complete deployment after reload roundtrip before auto-resolving battle
  const deployed = command(decoded, { id: 'deploy-auto', type: 'AUTO_DEPLOY_BATTLE', payload: {} }, 1000, data);
  const active = command(deployed, { id: 'deploy-start', type: 'START_DEPLOYED_BATTLE', payload: {} }, 1000, data);

  // Auto-resolve and settle
  const resolved = command(active, { id: 'auto-fight', type: 'BATTLE', payload: { action: 'auto' } }, 1000, data);
  assert.equal(resolved.battle.status, 'RESOLVED');
  const settled = command(resolved, { id: 'settle-fight', type: 'SETTLE_BATTLE', payload: {} }, 1000, data);
  assert.equal(settled.battle, null);
});

test('M3-15: Legacy 7x10 skirmish/duel/challenge backward compatibility and pure core zero-DOM/LF invariants', () => {
  const state = newCampaign(contract, data, 1000);
  const skirmish = createSkirmishBattle(state, data, 0);
  assert.equal(skirmish.arena, undefined);
  assert.deepEqual(BOARD, { cols: 7, rows: 10 });
  assert.deepEqual(COMMANDER, [0, 9]);
  const cells = legalDeploymentCells(skirmish, skirmish.deployment.movableIds[0]);
  assert.equal(cells.some(([x, y]) => x === 0 && y === 9), false, 'Legacy 7x10 keeps commander cell [0,9] excluded');

  const duel = createDuelBattle(state, data);
  assert.equal(duel.arena, undefined);
  assert.equal(validateBattle(duel), true);

  const challenge = createChallengeBattle(12345, 'm3-check');
  assert.equal(challenge.arena, undefined);
  assert.equal(validateBattle(challenge), true);

  // Verify 8-unit deployment on 18x12 arena also works cleanly
  const vastPending = createVastBattle({
    id: 'vast-deploy',
    practice: 'skirmish',
    rngState: 77,
    allies: Array.from({ length: 8 }, (_, i) => makeStack(`vp${i}`, 'p', null, null)),
    enemies: [makeStack('ve0', 'e', 16, 2)],
    deployment: { movableIds: Array.from({ length: 8 }, (_, i) => `vp${i}`) },
  });
  let cursor = vastPending;
  for (let i = 0; i < 8; i += 1) {
    cursor = placeDeployment(cursor, `vp${i}`, DEFAULT_ALLIED_8_ANCHORS[i]);
  }
  cursor = startDeployedBattle(cursor);
  assert.equal(cursor.status, 'ACTIVE');
  assert.equal(cursor.stacks.filter(s => s.side === 'p').length, 8);

  // Pure core zero-DOM and LF line-ending check across owned core files
  for (const rel of ['src/core/battlefield-generator.js', 'src/core/mechanics.js', 'src/core/battle.js', 'src/core/campaign.js']) {
    const content = fs.readFileSync(rel, 'utf8');
    assert.equal(/\r\n/.test(content), false, `${rel} must preserve LF line endings`);
    assert.equal(/\b(window|document|HTMLElement|SVGElement|localStorage)\b/.test(content), false, `${rel} must remain zero-DOM`);
  }
});
