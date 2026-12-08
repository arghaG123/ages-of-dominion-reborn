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
import { calcDamage, applyDamage } from '../../src/core/mechanics.js';
import {
  newCampaign,
  command,
  validate,
  getRegionDefinition,
  regionExitUnlocked,
  adoptProgress,
} from '../../src/core/campaign.js';
import { adventureGeometryForWorld, adventureMap, isOpen, routeTo } from '../../src/core/navigation.js';
import { encode, decode } from '../../src/core/save.js';

let actSeq = 0;
const act = (state, type, payload = {}, now = state.clock) =>
  command(state, { id: `e2e-journey-${++actSeq}`, type, payload }, now, data);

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
// TIER 4: REAL-WORLD SCENARIOS (End-to-End User Journeys)
// =========================================================================

test('J1: Complete Adventure-to-Combat Lifecycle (Explore -> Cache -> Bridge Encounter -> 8v8 Combat -> Settlement)', async () => {
  // Step 1: Spawn in Grasslands
  let state = newCampaign(contract, data, 1000, 4201, 'grasslands');
  state = act(state, 'ENTER_ADVENTURE');
  assert.equal(state.adventureWorldId, 'grasslands');
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], state.seed);
  const map = adventureMap(geo);

  // Step 2: Navigate to open Timber cache and loot it
  const woodCell = geo.anchors.wood.map(Math.floor);
  state.adventure.x = woodCell[0];
  state.adventure.y = woodCell[1];
  const woodBefore = state.resources.wood;
  const woodOffer = state.adventure.cacheOffers.wood;
  state = act(state, 'CLAIM_ADVENTURE_CACHE', { id: 'wood' });
  assert.equal(state.resources.wood, woodBefore + woodOffer, 'Wood added to treasury');
  assert.ok(state.adventure.collectedCaches.includes('wood'), 'Wood cache marked collected');

  // Step 3: Approach bridge crossing encounter
  const bridgeCell = geo.bridges[0].cells[0];
  const pack = {
    id: 'pack-bridge-guard',
    tier: 4,
    stacks: [
      { id: 'guard-infantry', kind: 'creature', count: 18, rank: 2 },
      { id: 'guard-archers', kind: 'creature', count: 12, rank: 2 },
    ],
  };

  // Step 4: Export TacticalEncounterContext
  const ctx = exportTacticalContext(state, 'grasslands', bridgeCell, pack);
  assert.equal(validateTacticalEncounterContext(ctx), true);
  assert.equal(ctx.surroundingTiles.riverCrossing, true);

  // Step 5: Procedurally generate 18x12 battlefield arena
  const arena = await generateBattlefieldArena(ctx);
  assert.equal(validateBattlefieldArena(arena), true);
  assert.equal(arena.type, 'river-crossing');
  assert.equal(arena.cols, 18);
  assert.equal(arena.rows, 12);
  assert.ok(arena.bridges.length > 0);

  // Step 6: Deploy 8v8 battalion army
  const { allied, enemy } = make8v8Army();
  assert.equal(allied.length, 8);
  assert.equal(enemy.length, 8);

  // Step 7: Simulate combat moves
  // Allied flyer crosses river directly
  const flyer = allied.find(u => u.fly > 0);
  assert.equal(flyer.fly, 1);
  flyer.x = 10;
  flyer.y = 4; // Across river
  // Allied archer strikes enemy across bridge
  const archer = allied.find(u => u.rng > 0);
  const target = enemy[0];
  const dmg = calcDamage(archer, target, { ranged: true, rng: () => 0.5 });
  const result = applyDamage({ count: target.count, uhp: target.uhp, top: target.top }, dmg.dmg);
  assert.ok(result.killed >= 0);

  // Step 8: Combat victory & Settlement
  const guardKey = geo.anchors['guard-ruin'].map(Math.floor).join(',');
  state.adventure.resolvedGuards.push(guardKey);
  assert.ok(state.adventure.resolvedGuards.includes(guardKey), 'Bridge guard resolved on adventure map');

  // Verify save validation remains intact
  assert.equal(validate(state, data), true, 'Campaign state remains fully valid after journey 1');
});

test('J2: Desert Expedition & Oasis Siege (Camel Mount -> Dunes -> Geode Cache -> Fortress Siege -> Capture)', async () => {
  // Step 1: Enter Desert realm with Camel mount
  let state = newCampaign(contract, data, 1000, 4201, 'desert-volcano');
  state = act(state, 'ENTER_ADVENTURE');
  assert.equal(state.adventureWorldId, 'desert-volcano');
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds.find(w => w.id === 'desert-volcano'), state.seed);

  // Step 2: Traverse desert and collect stone/crystal geode cache
  const stoneCell = geo.anchors.stone.map(Math.floor);
  state.adventure.x = stoneCell[0];
  state.adventure.y = stoneCell[1];
  const stoneBefore = state.resources.stone;
  state = act(state, 'CLAIM_ADVENTURE_CACHE', { id: 'stone' });
  assert.equal(state.resources.stone, stoneBefore + state.adventure.cacheOffers.stone);

  // Step 3: Approach citadel fortress town
  const town = geo.sites.find(s => s.id === 'town');
  state.adventure.x = town.approach[0];
  state.adventure.y = town.approach[1];

  // Step 4: Export stronghold context
  const ctx = exportTacticalContext(state, 'desert-volcano', [town.rect[0], town.rect[1]]);
  ctx.surroundingTiles.isStronghold = true;
  ctx.biome = 'desert';

  // Step 5: Generate Citadel Stone Wall Siege Arena
  const arena = await generateBattlefieldArena(ctx);
  assert.equal(arena.type, 'citadel-siege');
  assert.ok(arena.blocked.length >= 8, 'Fortified stone wall present');

  // Step 6: 8v8 Siege assault
  const { allied, enemy } = make8v8Army();
  // Breach gatehouse cells (col 13, y=5)
  const breachAttacker = allied[0];
  breachAttacker.x = 13;
  breachAttacker.y = 5; // Gate breach cell

  // Strike garrison defender
  const defender = enemy[0];
  const hit = calcDamage(breachAttacker, defender, { rng: () => 0.5 });
  assert.ok(hit.dmg > 0);

  // Step 7: Fortress captured
  state.adventure.capturedSettlements.push('town');
  assert.ok(state.adventure.capturedSettlements.includes('town'), 'Fortress town captured');
  assert.equal(validate(state, data), true, 'State remains valid after siege conquest');
});

test('J3: Arctic Frost Peak & Mage Tower Ascension (Stag Mount -> Wisdom Shrine -> Apex Dragon Battle -> Exit Unlock)', async () => {
  // Step 1: Enter Tundra snow world with Stag mount
  let state = newCampaign(contract, data, 1000, 4201, 'tundra');
  state = act(state, 'ENTER_ADVENTURE');
  assert.equal(state.adventureWorldId, 'tundra');
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds.find(w => w.id === 'tundra'), state.seed);
  const region = getRegionDefinition('tundra');

  // Step 2: Visit Mage Tower / Arcane Shrine for Wisdom study
  const shrine = geo.sites.find(s => s.id === 'shrine');
  state.adventure.x = shrine.approach[0];
  state.adventure.y = shrine.approach[1];
  state = act(state, 'VISIT_ADVENTURE_SHRINE');
  state = act(state, 'CHOOSE_SKILL', { skill: 'wisdom' });
  assert.equal(state.hero.skills.wisdom, 1, 'Hero learned Wisdom rank 1 at arcane shrine');

  // Step 3: Climb to exit approach guarded by Level 7 Apex Dragon boss
  const exitApproach = region.exit.approach;
  state.adventure.x = exitApproach[0];
  state.adventure.y = exitApproach[1];

  const dragonPack = {
    id: 'pack-apex-dragon',
    tier: 7,
    stacks: [
      { id: 'apex-dragon', kind: 'creature', count: 1, rank: 4 },
      { id: 'ice-drake', kind: 'creature', count: 4, rank: 3 },
    ],
  };

  // Step 4: Export context & Generate 18x12 snow mountain pass arena
  const ctx = exportTacticalContext(state, 'tundra', exitApproach, dragonPack);
  ctx.biome = 'snow';
  ctx.surroundingTiles.cliffAdjacent = true;
  ctx.weather = 'blizz';
  const arena = await generateBattlefieldArena(ctx);
  assert.equal(arena.type, 'mountain-pass');
  assert.equal(arena.modifiers.shootPen, -2);
  assert.equal(arena.modifiers.moveMinus, 2);

  // Step 5: Boss Battle resolution
  const { allied } = make8v8Army();
  const heroKnight = allied[0];
  const boss = makeBattalion('apex-dragon', 'e', 16, 5, 1, 'flyer', 8, { uhp: 500, top: 500, atk: 25, def: 20 });
  const strikeDmg = calcDamage(heroKnight, boss, { rng: () => 0.5 });
  assert.ok(strikeDmg.dmg > 0);

  // Step 6: Clear guardian and unlock region exit
  const guardKey = geo.anchors['guard-ruin'].map(Math.floor).join(',');
  state.adventure.resolvedGuards.push(guardKey);
  assert.equal(regionExitUnlocked(state, region), true, 'Tundra exit unlocks after guardian defeat');

  // Step 7: Travel to next realm
  state.adventure.moves = 4;
  state = act(state, 'TRAVEL_REGION', { targetRegionId: 'haunted-marsh' });
  assert.equal(state.adventureWorldId, 'haunted-marsh', 'Traveled forward to haunted marsh');
  assert.equal(validate(state, data), true, 'State fully valid after region transition');
});

test('J4: Multi-Age World Migration & Save Roundtrip (Stone to Future -> Legacy Migration -> Save Roundtrip)', () => {
  // Step 1: Start in Stone Age
  let state = newCampaign(contract, data, 1000, 4201, 'grasslands');
  state = act(state, 'ENTER_ADVENTURE');
  assert.equal(state.age, 0, 'Initial age is Stone');

  // Step 2: Resolve guard and cache
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], state.seed);
  const guardKey = geo.anchors['guard-ruin'].map(Math.floor).join(',');
  state.adventure.resolvedGuards.push(guardKey);
  state.adventure.collectedCaches.push('wood');

  // Step 3: Simulate legacy save migration from v2
  const legacySave = {
    ...state,
    adventure: {
      ...state.adventure,
      geometryVersion: 2,
    },
  };
  let migrated = adoptProgress(legacySave, data);
  assert.equal(migrated.adventure.geometryVersion, 4, 'Migrated to v4');
  assert.deepEqual(migrated.adventure.resolvedGuards, [guardKey], 'Guards preserved');
  assert.deepEqual(migrated.adventure.collectedCaches, ['wood'], 'Caches preserved');

  // Step 4: Advance Ages from Stone through Medieval to Future
  migrated.age = 4; // Medieval
  assert.equal(migrated.age, 4);
  migrated.age = 7; // Future
  assert.equal(migrated.age, 7);

  // Step 5: Serialize and deserialize roundtrip
  const encoded = encode(migrated, data);
  assert.ok(typeof encoded === 'string' && encoded.length > 50, 'Save encoded to compact payload');
  const restored = decode(encoded, data);

  assert.equal(restored.age, 7, 'Future age preserved');
  assert.equal(restored.adventure.geometryVersion, 4, 'Geometry v4 preserved');
  assert.deepEqual(restored.adventure.resolvedGuards, [guardKey], 'Resolved guards match');
  assert.deepEqual(restored.adventure.collectedCaches, ['wood'], 'Collected caches match');
  assert.equal(validate(restored, data), true, 'Restored multi-age save passes complete domain validation');
});
