import test from 'node:test';
import assert from 'node:assert/strict';
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import data from '../src/data/reference-data.json' with { type: 'json' };
import adventureWorlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import adventureRegions from '../src/data/adventure-regions.json' with { type: 'json' };
import naturalEnemies from '../src/data/natural-enemies.json' with { type: 'json' };
import {
  adoptProgress,
  command,
  deterministicGuardPack,
  getAdventureEncounterContext,
  hashInt,
  hashUnit,
  newCampaign,
  regionExitUnlocked,
  resolveGuardTier,
  stackTitle,
  validate
} from '../src/core/campaign.js';

test('M1-01: Save migration remaps legacy guard-mine literal strings and coordinates without Invalid journey error', () => {
  let state = newCampaign(contract, data, 1000, 7701, 'grasslands');
  state = command(state, { id: 'enter', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);
  state.adventure.resolvedGuards = ['guard-mine', '12,5'];
  
  // adoptProgress must cleanly remap without throwing
  adoptProgress(state, data);
  
  assert.equal(validate(state, data), true, 'State with legacy guard-mine resolves and passes validation');
  assert.ok(state.adventure.resolvedGuards.length > 0, 'Resolved guards retained after remapping');
  assert.equal(state.adventure.resolvedGuards.includes('guard-mine'), false, 'Literal string guard-mine was converted to valid coordinate key');
});

test('M1-02: regionExitUnlocked unlocks region symmetrically for legacy guard-mine and guard-cache', () => {
  let state = newCampaign(contract, data, 1000, 7702, 'haunted-marsh');
  state = command(state, { id: 'enter', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);
  const legacyRegionDef = {
    id: 'haunted-marsh',
    worldId: 'haunted-marsh',
    requiredObjectives: [
      { id: 'guard-exit', type: 'guard', targetId: 'guard-mine' }
    ]
  };
  const canonicalRegionDef = {
    id: 'haunted-marsh',
    worldId: 'haunted-marsh',
    requiredObjectives: [
      { id: 'guard-exit', type: 'guard', targetId: 'guard-cache' }
    ]
  };

  assert.equal(regionExitUnlocked(state, legacyRegionDef), false, 'Locked when guard is unresolved');
  assert.equal(regionExitUnlocked(state, canonicalRegionDef), false, 'Canonical guard-cache locked when unresolved');

  state.adventure.resolvedGuards = ['guard-mine'];
  adoptProgress(state, data);

  assert.equal(regionExitUnlocked(state, legacyRegionDef), true, 'Unlocks when legacy guard-mine was migrated via adoptProgress');
  assert.equal(regionExitUnlocked(state, canonicalRegionDef), true, 'Unlocks symmetrically when targetId is guard-cache');
});

test('M1-03: getAdventureEncounterContext exports full TacticalEncounterContext conforming to PROJECT.md', () => {
  const context = getAdventureEncounterContext('grasslands', [4, 4], [4, 5]);

  assert.equal(typeof context.encounterId, 'string');
  assert.equal(context.worldId, 'grasslands');
  assert.deepEqual(context.cell, [4, 4]);
  assert.deepEqual(context.origin, [4, 5]);
  assert.ok(['plains', 'ruins', 'desert', 'snow', 'forest', 'hills', 'swamp', 'waste'].includes(context.biome));
  assert.ok(['clear', 'rain', 'fog', 'storm', 'blizz', 'sand', 'heat'].includes(context.weather));
  
  // Verify surroundingTiles
  assert.equal(typeof context.surroundingTiles.waterAdjacent, 'boolean');
  assert.equal(typeof context.surroundingTiles.riverCrossing, 'boolean');
  assert.equal(typeof context.surroundingTiles.cliffAdjacent, 'boolean');
  assert.equal(typeof context.surroundingTiles.forestAdjacent, 'boolean');
  assert.equal(typeof context.surroundingTiles.isStronghold, 'boolean');

  // Verify enemyPack
  assert.equal(typeof context.enemyPack.id, 'string');
  assert.ok(Number.isInteger(context.enemyPack.tier) && context.enemyPack.tier >= 1 && context.enemyPack.tier <= 7);
  assert.ok(Array.isArray(context.enemyPack.stacks) && context.enemyPack.stacks.length > 0);
  assert.ok(context.enemyPack.stacks.every(s => typeof s.id === 'string' && typeof s.count === 'number' && s.count > 0));
});

test('M1-04: Deterministic encounter packs generate graduated natural enemies from Level 1 to Level 7', () => {
  const state = newCampaign(contract, data, 1000, 4242, 'grasslands');
  
  // Test Level 1 Skirmish
  const packLvl1 = deterministicGuardPack(state, data, 'grasslands', '2,2', 'guard-skirmish');
  assert.equal(packLvl1.tier, 1);
  assert.equal(packLvl1.boss, false);
  assert.ok(packLvl1.stacks.every(s => s.kind === 'creature'));

  // Test Level 1 Cache warm-up guard in grasslands
  const packCacheLvl1 = deterministicGuardPack(state, data, 'grasslands', '9,5', 'guard-cache');
  assert.equal(packCacheLvl1.tier, 1);
  assert.equal(packCacheLvl1.difficulty, 0.8);
  assert.ok(packCacheLvl1.stacks.length >= 2 && packCacheLvl1.stacks.every(s => s.kind === 'creature'));

  // Test Level 2 Ruin guard in grasslands
  const packLvl2 = deterministicGuardPack(state, data, 'grasslands', '10,5', 'guard-ruin');
  assert.equal(packLvl2.tier, 2);
  assert.equal(packLvl2.difficulty, 1.0);

  // Test Level 7 Apex Dragon Boss
  const packLvl7 = deterministicGuardPack(state, data, 'grasslands', '15,8', 'guard-dragon');
  assert.equal(packLvl7.tier, 7);
  assert.equal(packLvl7.boss, true);
  assert.ok(packLvl7.stacks[0].type.startsWith('dragon-'));

  // Determinism check: same inputs produce identical outputs
  const packLvl7Repeat = deterministicGuardPack(state, data, 'grasslands', '15,8', 'guard-dragon');
  assert.deepEqual(packLvl7, packLvl7Repeat, 'Deterministic encounter generation must be 100% reproducible');
});

test('M1-05: PRNG helpers hashUnit and hashInt satisfy deterministic distribution bounds', () => {
  const h1 = hashUnit('test-seed-1234');
  const h2 = hashUnit('test-seed-1234');
  assert.equal(h1, h2);
  assert.ok(Number.isInteger(h1) && h1 >= 0 && h1 < 4294967296);

  const roll = hashInt('test-seed-1234', 10);
  assert.ok(Number.isInteger(roll) && roll >= 0 && roll < 10);
});

test('M1-06: Purge verification: adventure-worlds.json contains zero active mines and all 12 worlds use outpost-fort', () => {
  for (const world of adventureWorlds) {
    const mineSites = world.geometry.sites.filter(s => s.id === 'mine');
    assert.equal(mineSites.length, 0, `${world.id} must contain 0 mine sites in geometry`);
    
    const outpostSites = world.geometry.sites.filter(s => s.id === 'outpost-fort');
    assert.equal(outpostSites.length, 1, `${world.id} must contain exactly 1 outpost-fort site`);
    assert.ok(outpostSites[0].landmark, `${world.id} outpost-fort must have a valid landmark`);
    assert.equal(outpostSites[0].landmark.includes('mine'), false, `${world.id} landmark must not mention mine`);
    assert.equal(outpostSites[0].landmark.includes('quarry'), false, `${world.id} landmark must not mention quarry`);
    assert.equal(outpostSites[0].landmark.includes('hoist'), false, `${world.id} landmark must not mention hoist`);

    // Guard anchors
    assert.equal(world.geometry.anchors['guard-mine'], undefined, `${world.id} must not have guard-mine anchor`);
    assert.ok(Array.isArray(world.geometry.anchors['guard-cache']), `${world.id} must have guard-cache anchor`);
  }

  // Contract verification
  const contractMine = contract.geometry.adventure.sites.find(s => s.id === 'mine');
  assert.equal(contractMine, undefined, 'contract geometry adventure sites must not contain mine');
  const contractOutpost = contract.geometry.adventure.sites.find(s => s.id === 'outpost-fort');
  assert.ok(contractOutpost, 'contract geometry adventure sites must contain outpost-fort');
  assert.ok(Array.isArray(contract.geometry.adventure.anchors['guard-cache']), 'contract anchors must contain guard-cache');
  assert.equal('guard-mine' in contract.geometry.adventure.anchors, false, 'contract anchors must not have guard-mine property');
  assert.equal(contract.geometry.adventure.anchors['guard-mine'], undefined, 'contract anchors guard-mine must be undefined');
});

test('M1-07: Regression safeguard: data.CREATURES retains exactly 8 entries and stackTitle resolves natural enemies', () => {
  assert.equal(Object.keys(data.CREATURES).length, 8, 'data.CREATURES must retain exactly 8 entries');
  assert.ok(Object.keys(naturalEnemies).length >= 26, 'naturalEnemies catalog must contain 26+ graduated enemy definitions');

  const redDragonTitle = stackTitle({ kind: 'creature', type: 'dragon-red', count: 1, rank: 2, age: 0 }, data);
  assert.equal(redDragonTitle, 'Ancient Red Dragon flyer ×1 rank 2');
});
