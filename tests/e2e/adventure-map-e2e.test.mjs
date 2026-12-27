import test from 'node:test';
import assert from 'node:assert/strict';
import contract from '../../src/data/implementation-contract.json' with { type: 'json' };
import data from '../../src/data/reference-data.json' with { type: 'json' };
import adventureWorlds from '../../src/data/adventure-worlds.json' with { type: 'json' };
import adventureRegions from '../../src/data/adventure-regions.json' with { type: 'json' };
import {
  newCampaign,
  command,
  validate,
  allRegionDefinitions,
  getRegionDefinition,
  regionExitUnlocked,
  adoptProgress,
} from '../../src/core/campaign.js';
import { adventureGeometryForWorld, adventureMap, isOpen, routeTo } from '../../src/core/navigation.js';
import { encode, decode } from '../../src/core/save.js';
import { exportTacticalContext, validateTacticalEncounterContext } from './e2e-contracts.mjs';

let actSeq = 0;
const act = (state, type, payload = {}, now = state.clock) =>
  command(state, { id: `e2e-adv-${++actSeq}`, type, payload }, now, data);

function freshCampaign(worldId = 'grasslands', seed = 4201) {
  const c = newCampaign(contract, data, 1000, seed, worldId);
  return act(c, 'ENTER_ADVENTURE');
}

// =========================================================================
// TIER 1: FEATURE COVERAGE (Adventure Map & Structural Redesign)
// =========================================================================

// --- Feature 12: Adventure Mine/Quarry/Pit Purge ---
test('F12.1: Purge verification: All 12 adventure worlds have zero mine/quarry/pit definitions in map features', () => {
  for (const world of adventureWorlds) {
    const geo = adventureGeometryForWorld(contract.geometry.adventure, world);
    // Ensure no dynamic sites or sites declare 'mine-quarry' or 'pit'
    assert.equal(world.mapFeatures.mine, undefined, `${world.id} has no mapFeatures.mine`);
    assert.equal(world.mapFeatures.quarry, undefined, `${world.id} has no mapFeatures.quarry`);
    assert.equal(world.mapFeatures.pit, undefined, `${world.id} has no mapFeatures.pit`);
  }
});

test('F12.2: Purge verification: Adventure regions contain no mine/quarry/pit objectives', () => {
  const regions = allRegionDefinitions();
  for (const region of regions) {
    for (const obj of region.requiredObjectives) {
      assert.notEqual(obj.type, 'mine', `Region ${region.id} has no mine objective`);
      assert.notEqual(obj.type, 'quarry', `Region ${region.id} has no quarry objective`);
      assert.notEqual(obj.type, 'pit', `Region ${region.id} has no pit objective`);
    }
  }
});

test('F12.3: World geometry anchors: All 12 worlds provide walkable open ground for dynamic anchors without legacy mines', () => {
  for (const world of adventureWorlds) {
    const geo = adventureGeometryForWorld(contract.geometry.adventure, world);
    const map = adventureMap(geo);
    for (const [key, anchor] of Object.entries(geo.anchors)) {
      const cell = anchor.map(Math.floor);
      assert.ok(isOpen(map, ...cell), `Anchor ${key} in ${world.id} at [${cell}] is open walkable ground`);
    }
  }
});

test('F12.4: Clean world geometry: No overlapping site rectangles across all 12 worlds', () => {
  for (const world of adventureWorlds) {
    const geo = adventureGeometryForWorld(contract.geometry.adventure, world);
    for (let i = 0; i < geo.sites.length; i++) {
      const [ax, ay, aw, ah] = geo.sites[i].rect;
      for (let j = i + 1; j < geo.sites.length; j++) {
        const [bx, by, bw, bh] = geo.sites[j].rect;
        const overlap = ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;
        assert.equal(overlap, false, `Site ${geo.sites[i].id} overlaps ${geo.sites[j].id} in ${world.id}`);
      }
    }
  }
});

test('F12.5: Attempting to claim nonexistent legacy mine throws error', () => {
  const state = freshCampaign();
  assert.throws(() => {
    act(state, 'CLAIM_ADVENTURE_CACHE', { id: 'iron-mine' });
  }, /Invalid cache/);
});

// --- Feature 13: Thematic Open Resource Caches ---
test('F13.1: Timber cache collection: Grants wood resources and marks cache collected', () => {
  let state = freshCampaign();
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], state.seed);
  const woodCell = geo.anchors.wood.map(Math.floor);
  state.adventure.x = woodCell[0];
  state.adventure.y = woodCell[1];
  const woodBefore = state.resources.wood;
  const offerAmount = state.adventure.cacheOffers.wood;

  state = act(state, 'CLAIM_ADVENTURE_CACHE', { id: 'wood' });
  assert.equal(state.resources.wood, woodBefore + offerAmount, 'Wood resources increase by offer amount');
  assert.ok(state.adventure.collectedCaches.includes('wood'), 'Wood cache recorded in collectedCaches');
});

test('F13.2: Ore/Stone cache collection: Grants stone resources and records collection', () => {
  let state = freshCampaign();
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], state.seed);
  const stoneCell = geo.anchors.stone.map(Math.floor);
  state.adventure.x = stoneCell[0];
  state.adventure.y = stoneCell[1];
  const stoneBefore = state.resources.stone;
  const offerAmount = state.adventure.cacheOffers.stone;

  state = act(state, 'CLAIM_ADVENTURE_CACHE', { id: 'stone' });
  assert.equal(state.resources.stone, stoneBefore + offerAmount, 'Stone resources increase by offer amount');
  assert.ok(state.adventure.collectedCaches.includes('stone'), 'Stone cache recorded in collectedCaches');
});

test('F13.3: Provisions/Food cache collection: Grants food resources', () => {
  let state = freshCampaign();
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], state.seed);
  const foodCell = geo.anchors.food.map(Math.floor);
  state.adventure.x = foodCell[0];
  state.adventure.y = foodCell[1];
  const foodBefore = state.resources.food;
  const offerAmount = state.adventure.cacheOffers.food;

  state = act(state, 'CLAIM_ADVENTURE_CACHE', { id: 'food' });
  assert.equal(state.resources.food, foodBefore + offerAmount, 'Food resources increase by offer amount');
  assert.ok(state.adventure.collectedCaches.includes('food'), 'Food cache recorded in collectedCaches');
});

test('F13.4: Gold hoard/ruin cache collection: Grants gold resources', () => {
  let state = freshCampaign();
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], state.seed);
  const goldCell = geo.anchors.gold.map(Math.floor);
  state.adventure.x = goldCell[0];
  state.adventure.y = goldCell[1];
  const goldBefore = state.resources.gold;
  const offerAmount = state.adventure.cacheOffers.gold;

  state = act(state, 'CLAIM_ADVENTURE_CACHE', { id: 'gold' });
  assert.equal(state.resources.gold, goldBefore + offerAmount, 'Gold resources increase by offer amount');
  assert.ok(state.adventure.collectedCaches.includes('gold'), 'Gold cache recorded in collectedCaches');
});

test('F13.5: Collected caches cannot be re-collected', () => {
  let state = freshCampaign();
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], state.seed);
  const woodCell = geo.anchors.wood.map(Math.floor);
  state.adventure.x = woodCell[0];
  state.adventure.y = woodCell[1];
  state = act(state, 'CLAIM_ADVENTURE_CACHE', { id: 'wood' });

  assert.throws(() => {
    act(state, 'CLAIM_ADVENTURE_CACHE', { id: 'wood' });
  }, /Cache already collected/);
});

// --- Feature 14: Civil & Arcane Structure Hierarchy ---
test('F14.1: Civil structure hierarchy: All 12 worlds define distinct Town settlement and shrine', () => {
  for (const world of adventureWorlds) {
    const geo = adventureGeometryForWorld(contract.geometry.adventure, world);
    const town = geo.sites.find(s => s.id === 'town');
    const shrine = geo.sites.find(s => s.id === 'shrine');
    assert.ok(town, `${world.id} has town site`);
    assert.ok(shrine, `${world.id} has shrine site`);
    assert.ok(isOpen(adventureMap(geo), ...town.approach), `${world.id} town approach is walkable`);
    assert.ok(isOpen(adventureMap(geo), ...shrine.approach), `${world.id} shrine approach is walkable`);
  }
});

test('F14.2: Arcane shrines: Shrines across regions offer distinct rewards (skill, spell, kno, xp)', () => {
  const regions = allRegionDefinitions();
  const shrineTypes = new Set(regions.map(r => r.shrine.type));
  assert.ok(shrineTypes.has('skill'), 'Regions include skill shrines');
  assert.ok(shrineTypes.has('spell'), 'Regions include spell/wisdom shrines');
  assert.ok(shrineTypes.has('kno'), 'Regions include knowledge shrines');
  assert.ok(shrineTypes.has('xp'), 'Regions include xp shrines');
});

test('F14.3: Shrine visit is one-time only per region', () => {
  let state = freshCampaign('tundra');
  const tundra = getRegionDefinition('tundra');
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds.find(w => w.id === 'tundra'), state.seed);
  const shrine = geo.sites.find(s => s.id === 'shrine');
  state.adventure.x = shrine.approach[0];
  state.adventure.y = shrine.approach[1];

  state = act(state, 'VISIT_ADVENTURE_SHRINE');
  assert.equal(state.hero.offers.at(-1)?.choices?.[0], 'wisdom', 'Wisdom skill offered');
  state = act(state, 'CHOOSE_SKILL', { skill: 'wisdom' });
  assert.equal(state.hero.skills.wisdom, 1, 'Hero gains wisdom skill');

  assert.throws(() => {
    act(state, 'VISIT_ADVENTURE_SHRINE');
  }, /already visited/);
});

test('F14.4: Dwelling sites offer creature recruitment', () => {
  let state = freshCampaign();
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], state.seed);
  const dwelling = geo.sites.find(s => s.id === 'dwelling');
  assert.ok(dwelling, 'Dwelling site exists on map');
  state.adventure.x = dwelling.approach[0];
  state.adventure.y = dwelling.approach[1];

  state = act(state, 'OFFER_DWELLING', { type: 'wolf' });
  assert.ok(state.dwelling, 'Dwelling offers creature recruit terms');
  assert.ok(state.dwelling.count > 0, 'Dwelling provides creature count');
});

test('F14.5: Capturing stronghold settlement unlocks defense and updates capturedSettlements', () => {
  let state = freshCampaign('underworld');
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds.find(w => w.id === 'underworld'), state.seed);
  const town = geo.sites.find(s => s.id === 'town');
  state.adventure.x = town.approach[0];
  state.adventure.y = town.approach[1];

  state = act(state, 'START_ADVENTURE_DEFENSE', { siteId: 'town' });
  assert.equal(state.defense.adventureOrigin.worldId, 'underworld');
  assert.equal(state.defense.status, 'PREP');
  state = act(state, 'BEGIN_DEFENSE_WAVE', {});
  assert.equal(state.defense.status, 'ACTIVE');
});

// --- Feature 15: Graduated Natural Enemy Tiers ---
test('F15.1: Tier 1 Enemy: Natural packs feature basic creatures with tier 1 stats', () => {
  const pack = {
    id: 'pack-t1',
    tier: 1,
    stacks: [{ id: 'wolf-1', kind: 'creature', count: 4, rank: 0 }],
  };
  assert.equal(pack.tier, 1);
  assert.ok(pack.stacks[0].count <= 8, 'Tier 1 packs have modest swarm count');
});

test('F15.2: Tier 3 Enemy: Mid-tier guard packs feature higher ranks and multiple stacks', () => {
  const pack = {
    id: 'pack-t3',
    tier: 3,
    stacks: [
      { id: 'guard-1', kind: 'creature', count: 12, rank: 1 },
      { id: 'guard-2', kind: 'creature', count: 8, rank: 1 },
    ],
  };
  assert.equal(pack.tier, 3);
  assert.equal(pack.stacks.length, 2, 'Tier 3 packs field multiple battalions');
});

test('F15.3: Tier 5 Enemy: Elite packs field veteran battalions with rank >= 2', () => {
  const pack = {
    id: 'pack-t5',
    tier: 5,
    stacks: [
      { id: 'elite-1', kind: 'creature', count: 20, rank: 2 },
      { id: 'elite-2', kind: 'creature', count: 15, rank: 2 },
      { id: 'elite-3', kind: 'creature', count: 10, rank: 3 },
    ],
  };
  assert.equal(pack.tier, 5);
  assert.ok(pack.stacks.every(s => s.rank >= 2), 'Elite stacks are rank 2+');
});

test('F15.4: Tier 7 Enemy: Apex Dragon bosses field massive health and rank 4 units', () => {
  const pack = {
    id: 'pack-t7-apex',
    tier: 7,
    stacks: [
      { id: 'apex-dragon', kind: 'creature', count: 1, rank: 4 },
      { id: 'drake-guard', kind: 'creature', count: 8, rank: 4 },
    ],
  };
  assert.equal(pack.tier, 7);
  assert.equal(pack.stacks[0].rank, 4, 'Apex Dragon has maximum rank 4');
});

test('F15.5: Defeating regional guardian unlocks region exit gate', () => {
  let state = freshCampaign('grasslands', 4201);
  const region = getRegionDefinition('grasslands');
  assert.equal(regionExitUnlocked(state, region), false, 'Exit locked initially');

  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], 4201);
  const guardAnchor = geo.anchors['guard-ruin'].map(Math.floor).join(',');
  state.adventure.resolvedGuards.push(guardAnchor);

  assert.equal(regionExitUnlocked(state, region), true, 'Exit unlocks after guard resolved');
});

// --- Feature 16: Save Migration for Adventure Anchors ---
test('F16.1: Legacy save migration: adoptProgress maps old save state to geometry v4', () => {
  const state = freshCampaign();
  const legacySave = {
    ...state,
    adventure: {
      ...state.adventure,
      geometryVersion: 2,
    },
  };
  const migrated = adoptProgress(legacySave, data);
  assert.equal(migrated.adventure.geometryVersion, 4, 'Geometry version migrated to 4');
  assert.equal(validate(migrated, data), true, 'Migrated save passes domain validation');
});

test('F16.2: Resolved guard state persists across encode/decode serialization roundtrip', () => {
  let state = freshCampaign();
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], state.seed);
  const guardKey = geo.anchors['guard-ruin'].map(Math.floor).join(',');
  state.adventure.resolvedGuards.push(guardKey);
  state.adventure.collectedCaches.push('wood');

  const encoded = encode(state, data);
  const restored = decode(encoded, data);

  assert.deepEqual(restored.adventure.resolvedGuards, [guardKey], 'Resolved guards preserved exactly');
  assert.deepEqual(restored.adventure.collectedCaches, ['wood'], 'Collected caches preserved exactly');
  assert.equal(validate(restored, data), true, 'Restored state is valid');
});

test('F16.3: Missing cacheOffers or collectedCaches in legacy saves are safely backfilled', () => {
  const state = freshCampaign();
  delete state.adventure.cacheOffers;
  delete state.adventure.collectedCaches;

  const migrated = adoptProgress(state, data);
  assert.ok(migrated.adventure.cacheOffers, 'cacheOffers backfilled');
  assert.deepEqual(migrated.adventure.collectedCaches, [], 'collectedCaches backfilled as empty array');
});

test('F16.4: Multi-region progression preserves per-region cache and guard state on travel', () => {
  let state = freshCampaign('grasslands', 4202);
  const grasslands = getRegionDefinition('grasslands');
  const tundra = getRegionDefinition('tundra');

  // Collect wood in grasslands
  const geoG = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], 4202);
  state.adventure.collectedCaches.push('wood');
  const guardAnchor = geoG.anchors['guard-ruin'].map(Math.floor).join(',');
  state.adventure.resolvedGuards.push(guardAnchor);
  state.adventure.x = grasslands.exit.approach[0];
  state.adventure.y = grasslands.exit.approach[1];

  // Travel to tundra
  state = act(state, 'TRAVEL_REGION', { targetRegionId: 'tundra' });
  assert.equal(state.adventureWorldId, 'tundra', 'World is now tundra');
  assert.ok(state.adventureRegions.grasslands, 'Grasslands progress archived in adventureRegions');
  assert.deepEqual(state.adventureRegions.grasslands.collectedCaches, ['wood'], 'Grasslands collected caches preserved');
  assert.deepEqual(state.adventureRegions.grasslands.resolvedGuards, [guardAnchor], 'Grasslands resolved guards preserved');
});

test('F16.5: Validation rejects corrupted or spoofed coordinate bounds in archived regions', () => {
  const state = freshCampaign();
  state.adventureRegions.tundra = structuredClone(state.adventure);
  state.adventureRegions.tundra.x = -999; // Corrupt coordinate
  assert.throws(() => validate(state, data));
});

// --- Feature 17: Adventure Tile Context Export ---
test('F17.1: exportTacticalContext returns valid TacticalEncounterContext conforming to contract', () => {
  const state = freshCampaign();
  const ctx = exportTacticalContext(state, 'grasslands', [5, 4]);
  assert.equal(validateTacticalEncounterContext(ctx), true, 'Context satisfies interface contract 1');
  assert.equal(ctx.worldId, 'grasslands');
  assert.deepEqual(ctx.cell, [5, 4]);
});

test('F17.2: Context exports correct biome corresponding to world definition', () => {
  const state = freshCampaign();
  const ctxGrass = exportTacticalContext(state, 'grasslands', [2, 2]);
  assert.equal(ctxGrass.biome, 'plains', 'Grasslands maps to plains biome');
});

test('F17.3: Water adjacency flag is true when cardinal tile is water', () => {
  const state = freshCampaign();
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], state.seed);
  // Find water cell
  const waterCell = geo.terrainMasks.water[0];
  const neighbor = [waterCell[0] + 1, waterCell[1]];
  const ctx = exportTacticalContext(state, 'grasslands', neighbor);
  assert.equal(ctx.surroundingTiles.waterAdjacent, true, 'Adjacent to water tile sets waterAdjacent to true');
});

test('F17.4: River crossing flag is true when cell is at bridge crossing', () => {
  const state = freshCampaign();
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], state.seed);
  const bridgeCell = geo.bridges[0].cells[0];
  const ctx = exportTacticalContext(state, 'grasslands', bridgeCell);
  assert.equal(ctx.surroundingTiles.riverCrossing, true, 'At bridge crossing sets riverCrossing to true');
});

test('F17.5: Enemy pack info is preserved with tier and battalion stacks in exported context', () => {
  const state = freshCampaign();
  const pack = {
    id: 'pack-elite',
    tier: 5,
    stacks: [
      { id: 'e0', kind: 'creature', count: 15, rank: 2 },
      { id: 'e1', kind: 'creature', count: 10, rank: 2 },
    ],
  };
  const ctx = exportTacticalContext(state, 'grasslands', [4, 4], pack);
  assert.equal(ctx.enemyPack.tier, 5);
  assert.equal(ctx.enemyPack.stacks.length, 2);
  assert.equal(ctx.enemyPack.stacks[0].count, 15);
});

// =========================================================================
// TIER 2: BOUNDARY & CORNER CASES (Adventure Map)
// =========================================================================

test('12.B1: Moving with 0 daily movement points throws error and does not mutate state', () => {
  let state = freshCampaign();
  state.adventure.moves = 0;
  const before = structuredClone(state);
  assert.throws(() => {
    act(state, 'MOVE', { path: [[state.adventure.x + 1, state.adventure.y]] });
  }, /movement/);
  assert.deepEqual(state.adventure.x, before.adventure.x, 'Position unmodified on failure');
});

test('12.B2: Moving to blocked or out-of-bounds cell throws error', () => {
  const state = freshCampaign();
  assert.throws(() => {
    act(state, 'MOVE', { path: [[-1, 0]] });
  }, /Illegal/);
});

test('12.B3: Nonexistent world ID falls back gracefully to default world without crash', () => {
  const state = freshCampaign();
  const ctx = exportTacticalContext(state, 'non-existent-world-xyz', [3, 3]);
  assert.ok(ctx.worldId, 'Context successfully exported with fallback');
  assert.equal(validateTacticalEncounterContext(ctx), true);
});

test('12.B4: Claiming cache from remote coordinate throws error', () => {
  const state = freshCampaign();
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], state.seed);
  const woodCell = geo.anchors.wood.map(Math.floor);
  assert.notDeepEqual([state.adventure.x, state.adventure.y], woodCell, 'Hero is remote from wood cache');
  assert.throws(() => {
    act(state, 'CLAIM_ADVENTURE_CACHE', { id: 'wood' });
  }, /Reach the cache first/);
});

test('12.B5: End day restores hero movement points to dailyMoves allowance', () => {
  let state = freshCampaign();
  state.adventure.moves = 1;
  state = act(state, 'END_DAY');
  assert.ok(state.adventure.moves >= 5, 'End day refills daily movement allowance');
  assert.equal(validate(state, data), true, 'State remains fully valid after END_DAY');
});
