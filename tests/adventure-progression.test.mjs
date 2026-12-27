import test from 'node:test';
import assert from 'node:assert/strict';
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import data from '../src/data/reference-data.json' with { type: 'json' };
import adventureWorlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import {
  newCampaign, command, validate, getRegionDefinition, allRegionDefinitions,
  regionExitUnlocked, heroStats, manaMax, DEFAULT_ADVENTURE_WORLD_ID,
  adoptProgress
} from '../src/core/campaign.js';
import { encode, decode } from '../src/core/save.js';
import { adventureGeometryForWorld, adventureMap } from '../src/core/navigation.js';

test('A01: all 12 Adventure regions are defined and form a connected 12-world progression', () => {
  const regions = allRegionDefinitions();
  assert.equal(regions.length, 12, '12 distinct regions defined');

  const worldIds = adventureWorlds.map(w => w.id);
  assert.deepEqual(regions.map(r => r.worldId), worldIds, 'regions match the 12 adventure worlds in order');

  for (let index = 0; index < regions.length; index++) {
    const region = regions[index];
    assert.equal(region.order, index + 1, `region ${region.id} has order ${index + 1}`);
    assert.ok(region.title, `${region.id} has a title`);
    assert.ok(region.realm, `${region.id} has a realm name`);
    assert.ok(Array.isArray(region.entrance) && region.entrance.length === 2, `${region.id} has entrance coords`);
    assert.ok(region.exit && Array.isArray(region.exit.cell) && Array.isArray(region.exit.approach), `${region.id} has exit info`);
    assert.ok(region.exit.landmark, `${region.id} has exit landmark`);
    assert.ok(region.shrine && ['skill', 'spell', 'kno', 'xp'].includes(region.shrine.type), `${region.id} has distinct shrine type`);
    assert.ok(Array.isArray(region.requiredObjectives), `${region.id} has required objectives`);

    // Verify chain links
    if (index === 0) {
      assert.equal(region.prevRegionId, null, 'first region has no previous region');
    } else {
      assert.equal(region.prevRegionId, regions[index - 1].id, `${region.id} prev link points to ${regions[index - 1].id}`);
    }

    if (index === regions.length - 1) {
      assert.equal(region.nextRegionId, null, 'last region has no next region');
    } else {
      assert.equal(region.nextRegionId, regions[index + 1].id, `${region.id} next link points to ${regions[index + 1].id}`);
    }

    // Lookup helper
    assert.equal(getRegionDefinition(region.id)?.id, region.id);
    assert.equal(getRegionDefinition(region.worldId)?.id, region.id);
  }
});

test('A02: region exit is locked until regional guardian is defeated', () => {
  let state = newCampaign(contract, data, 1000, 4201, 'grasslands');
  state = command(state, { id: 'enter-1', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);

  const region = getRegionDefinition('grasslands');
  assert.equal(regionExitUnlocked(state, region), false, 'exit starts locked before guardian cleared');

  // Move hero directly to exit approach
  state.adventure.x = region.exit.approach[0];
  state.adventure.y = region.exit.approach[1];

  // Attempting travel while locked throws error
  assert.throws(() => {
    command(state, { id: 'travel-blocked', type: 'TRAVEL_REGION', payload: { targetRegionId: 'tundra' } }, 1000, data);
  }, /Required regional objectives not met/);

  // Clear the required guardian
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], 4201);
  const guardAnchor = geo.anchors['guard-ruin'];
  const guardKey = `${Math.floor(guardAnchor[0])},${Math.floor(guardAnchor[1])}`;
  state.adventure.resolvedGuards.push(guardKey);

  assert.equal(regionExitUnlocked(state, region), true, 'exit unlocks after guardian defeated');
});

test('A02 & A04: region travel forward preserves movement points and loads target region', () => {
  let state = newCampaign(contract, data, 1000, 4202, 'grasslands');
  state = command(state, { id: 'enter-1', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);

  const grasslands = getRegionDefinition('grasslands');
  const tundra = getRegionDefinition('tundra');

  // Hero starts with 5 daily moves; spend 2 moves so 3 remain
  state.adventure.moves = 3;
  state.adventure.x = grasslands.exit.approach[0];
  state.adventure.y = grasslands.exit.approach[1];

  // Resolve exit guardian
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], 4202);
  const guardAnchor = geo.anchors['guard-ruin'];
  state.adventure.resolvedGuards.push(`${Math.floor(guardAnchor[0])},${Math.floor(guardAnchor[1])}`);

  // Travel to tundra
  state = command(state, { id: 'travel-1', type: 'TRAVEL_REGION', payload: { targetRegionId: 'tundra' } }, 1000, data);

  assert.equal(state.adventureWorldId, 'tundra', 'world ID updated to tundra');
  assert.equal(state.adventure.moves, 3, 'movement points preserved without artificial refill');
  assert.deepEqual([state.adventure.x, state.adventure.y], tundra.entrance, 'hero placed at target entrance');
  assert.ok(state.adventure.visited.includes(`${tundra.entrance[0]},${tundra.entrance[1]}`), 'landing cell marked visited');

  // Verify origin region state saved in adventureRegions
  assert.ok(state.adventureRegions.grasslands, 'grasslands state saved in adventureRegions');
  assert.ok(state.adventureRegions.grasslands.resolvedGuards.length > 0, 'grasslands guards retained');
});

test('A01 & A05: backtracking restores visited region progress without resetting caches or guards', () => {
  let state = newCampaign(contract, data, 1000, 4203, 'grasslands');
  state = command(state, { id: 'enter-1', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);

  const grasslands = getRegionDefinition('grasslands');
  const tundra = getRegionDefinition('tundra');

  // Collect food cache in grasslands
  const geoGrasslands = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], 4203);
  const foodAnchor = geoGrasslands.anchors.food;
  state.adventure.x = Math.floor(foodAnchor[0]);
  state.adventure.y = Math.floor(foodAnchor[1]);
  state = command(state, { id: 'claim-cache-1', type: 'CLAIM_ADVENTURE_CACHE', payload: { id: 'food' } }, 1000, data);
  assert.ok(state.adventure.collectedCaches.includes('food'));

  // Clear guard and move to exit
  const guardAnchor = geoGrasslands.anchors['guard-ruin'];
  state.adventure.resolvedGuards.push(`${Math.floor(guardAnchor[0])},${Math.floor(guardAnchor[1])}`);
  state.adventure.x = grasslands.exit.approach[0];
  state.adventure.y = grasslands.exit.approach[1];

  // Travel to tundra
  state = command(state, { id: 'travel-fwd', type: 'TRAVEL_REGION', payload: { targetRegionId: 'tundra' } }, 1000, data);
  assert.equal(state.adventureWorldId, 'tundra');

  // Now backtrack from tundra entrance back to grasslands
  state.adventure.x = tundra.entrance[0];
  state.adventure.y = tundra.entrance[1];
  state = command(state, { id: 'travel-back', type: 'TRAVEL_REGION', payload: { targetRegionId: 'grasslands' } }, 1000, data);

  assert.equal(state.adventureWorldId, 'grasslands', 'returned to grasslands');
  assert.ok(state.adventure.collectedCaches.includes('food'), 'food cache remains collected on return');
  assert.ok(state.adventure.resolvedGuards.length > 0, 'guards remain cleared on return');
  assert.deepEqual([state.adventure.x, state.adventure.y], grasslands.exit.approach, 'backtracking places hero at exit approach');
});

test('A09: distinct shrines grant permanent Knowledge preserving progression invariant, Wisdom, XP, and skills', () => {
  // 1. Knowledge Shrine (e.g. haunted-marsh)
  let stateKno = newCampaign(contract, data, 1000, 4204, 'haunted-marsh');
  stateKno = command(stateKno, { id: 'enter-kno', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);

  const initialKno = heroStats(stateKno, data).kno;
  const initialManaMax = manaMax(stateKno, data);
  const boughtBefore = Object.values(stateKno.hero.bonus).reduce((a, b) => a + b, 0);

  // Position at shrine approach
  const geoMarsh = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[2], 4204);
  const shrineApproach = geoMarsh.sites.find(s => s.id === 'shrine').approach;
  stateKno.adventure.x = shrineApproach[0];
  stateKno.adventure.y = shrineApproach[1];

  stateKno = command(stateKno, { id: 'claim-kno', type: 'CLAIM_ADVENTURE_SHRINE_KNO', payload: {} }, 1000, data);

  assert.equal(stateKno.hero.shrineBonus.kno, 1, 'permanent +1 shrine bonus to Knowledge');
  assert.equal(heroStats(stateKno, data).kno, initialKno + 1, 'effective Knowledge increased by 1');
  assert.equal(manaMax(stateKno, data), initialManaMax + 10, 'manaMax increased by 10');

  // Verify progression invariant: bought + points === level - 1
  const boughtAfter = Object.values(stateKno.hero.bonus).reduce((a, b) => a + b, 0);
  assert.equal(boughtAfter, boughtBefore, 'hero.bonus is untouched by shrine bonus');
  assert.equal(boughtAfter + stateKno.hero.points, stateKno.hero.level - 1, 'hero progression invariant strictly preserved');

  // Once-only: second claim throws
  assert.throws(() => {
    command(stateKno, { id: 'claim-kno-again', type: 'CLAIM_ADVENTURE_SHRINE_KNO', payload: {} }, 1000, data);
  }, /Shrine already visited/);

  // 2. Wisdom Shrine (e.g. tundra)
  let stateWis = newCampaign(contract, data, 1000, 4205, 'tundra');
  stateWis = command(stateWis, { id: 'enter-wis', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);
  assert.equal(stateWis.hero.skills.wisdom, 0);

  const geoTundra = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[1], 4205);
  const wisShrineApproach = geoTundra.sites.find(s => s.id === 'shrine').approach;
  stateWis.adventure.x = wisShrineApproach[0];
  stateWis.adventure.y = wisShrineApproach[1];

  stateWis = command(stateWis, { id: 'claim-wis', type: 'CLAIM_ADVENTURE_SHRINE_WISDOM', payload: {} }, 1000, data);
  assert.equal(stateWis.hero.skills.wisdom, 1, 'Wisdom increased from rank 0 to rank 1');

  // 3. XP Shrine (e.g. desert-volcano)
  let stateXp = newCampaign(contract, data, 1000, 4206, 'desert-volcano');
  stateXp = command(stateXp, { id: 'enter-xp', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);

  const geoVolcano = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[3], 4206);
  const xpShrineApproach = geoVolcano.sites.find(s => s.id === 'shrine').approach;
  stateXp.adventure.x = xpShrineApproach[0];
  stateXp.adventure.y = xpShrineApproach[1];

  stateXp = command(stateXp, { id: 'claim-xp', type: 'CLAIM_ADVENTURE_SHRINE_XP', payload: {} }, 1000, data);
  // 150 XP on level 1 hero triggers level up to 2 (140 XP required), leaving 10 residual XP
  assert.equal(stateXp.hero.level, 2, 'awarded 150 hero XP leveling hero to 2');
  assert.equal(stateXp.hero.xp, 10, '10 leftover XP');

  // 4. Contextual VISIT_ADVENTURE_SHRINE dispatches based on region
  let stateContext = newCampaign(contract, data, 1000, 4207, 'haunted-marsh');
  stateContext = command(stateContext, { id: 'enter-ctx', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);
  stateContext.adventure.x = shrineApproach[0];
  stateContext.adventure.y = shrineApproach[1];
  stateContext = command(stateContext, { id: 'visit-shrine-auto', type: 'VISIT_ADVENTURE_SHRINE', payload: {} }, 1000, data);
  assert.equal(stateContext.hero.shrineBonus.kno, 1, 'VISIT_ADVENTURE_SHRINE correctly dispatched Knowledge shrine');
});

test('A07 & A08: defeat in tactical combat clears pending encounter and retreats safely without softlock', () => {
  let state = newCampaign(contract, data, 1000, 4208, 'grasslands');
  state = command(state, { id: 'enter-1', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);

  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], state.seed);
  const cell = geo.anchors['guard-ruin'].map(Math.floor);
  const origin = [cell[0], cell[1] + 1];
  [state.adventure.x, state.adventure.y] = origin;
  state = command(state, { id: 'approach-defeat-guard', type: 'MOVE', payload: { path: [cell] } }, 1000, data);

  // Begin encounter and complete F04 deployment to get a valid active battle object
  state = command(state, { id: 'begin-battle', type: 'BEGIN_ENCOUNTER', payload: {} }, 1000, data);
  assert.ok(state.battle, 'battle created');
  assert.equal(state.battle.status, 'PENDING', 'F04: encounter enters PENDING deployment phase');
  state = command(state, { id: 'auto-deploy-battle', type: 'AUTO_DEPLOY_BATTLE', payload: {} }, 1000, data);
  state = command(state, { id: 'start-deployed-battle', type: 'START_DEPLOYED_BATTLE', payload: {} }, 1000, data);
  assert.equal(state.battle.status, 'ACTIVE', 'battle transitions to ACTIVE after START_DEPLOYED_BATTLE');

  // Simulate battle where player was defeated (all player stacks dead)
  for (const s of state.battle.stacks) {
    if (s.side === 'p') {
      s.count = 0;
      s.dead = true;
      s.top = 0;
    }
  }
  state.battle.status = 'RESOLVED';
  state.battle.pendingSettlement = true;
  state.battle.settled = false;
  state.battle.outcome = { winner: 'e', reward: false };

  state = command(state, { id: 'settle-defeat', type: 'SETTLE_BATTLE', payload: {} }, 1000, data);

  assert.equal(state.battle, null, 'battle settled');
  assert.equal(state.adventure.pendingEncounter, null, 'pending encounter cleared on defeat to prevent softlock');
  assert.deepEqual([state.adventure.x, state.adventure.y], origin, 'hero retreated safely to origin');
});

test('A07 & A08: registered hostile settlement capture on victory', () => {
  let state = newCampaign(contract, data, 1000, 4209, 'underworld');
  state = command(state, { id: 'enter-1', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);

  const site = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds.find(w => w.id === 'underworld'), state.seed).sites.find(s => s.id === 'town');
  [state.adventure.x, state.adventure.y] = site.approach;
  state = command(state, { id: 'start-defense-1', type: 'START_ADVENTURE_DEFENSE', payload: { siteId: 'town' } }, 1000, data);

  assert.ok(state.defense, 'defense session created');
  assert.equal(state.defense.adventureOrigin?.siteId, 'town');

  // Simulate defense victory: mark all queue enemies spawned, defeated, and sync enemies array
  for (const enemy of state.defense.queue) {
    enemy.spawned = true;
    enemy.hp = 0;
    enemy.progress = 10;
    enemy.leaked = false;
  }
  state.defense.enemies = [...state.defense.queue];
  state.defense.clearedWaves = state.defense.waves;
  state.defense.status = 'RESOLVED';
  state.defense.pendingSettlement = true;
  state.defense.winner = 'p';

  state = command(state, { id: 'settle-defense-1', type: 'SETTLE_DEFENSE', payload: {} }, 1000, data);

  assert.equal(state.defense, null, 'defense settled');
  assert.ok(state.adventure.capturedSettlements.includes('town'), 'outpost captured under player banner');
});

test('A01: multi-region campaign save and reload preserves full state across regions', () => {
  let state = newCampaign(contract, data, 1000, 4210, 'grasslands');
  state = command(state, { id: 'enter-1', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);

  // Valid claimed shrine sources and registered captured sites, not fabricated grants.
  state.hero.shrineBonus.kno = 2;
  state.hero.shrineGrantSources = ['haunted-marsh', 'archipelago'];
  state.adventure.capturedSettlements = ['mine'];
  for (const worldId of ['haunted-marsh', 'archipelago', 'tundra']) {
    let regionState = newCampaign(contract, data, 1000, state.seed, worldId);
    regionState = command(regionState, { id: 'enter-fixture', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);
    if (worldId !== 'tundra') regionState.adventure.claimedSites.push('shrine');
    else {
      regionState.adventure.collectedCaches.push('food');
      regionState.adventure.capturedSettlements.push('mill');
    }
    state.adventureRegions[worldId] = regionState.adventure;
  }

  const encoded = encode(state, data);
  const restored = decode(encoded, data);

  assert.equal(validate(restored, data), true, 'restored state validates');
  assert.equal(restored.hero.shrineBonus.kno, 2, 'shrine bonus preserved');
  assert.equal(restored.adventureRegions.tundra.collectedCaches[0], 'food', 'tundra cache preserved');
  assert.equal(restored.adventureRegions.tundra.capturedSettlements[0], 'mill', 'tundra settlement preserved');
});

test('A09: Knowledge shrine increases mana cap by +10 without silently refilling mana', () => {
  let state = newCampaign(contract, data, 1000, 4211, 'haunted-marsh');
  state = command(state, { id: 'enter-kno', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);

  // Set hero mana to 2 out of 10
  state.hero.mana = 2;
  const initialManaMax = manaMax(state, data);
  assert.equal(initialManaMax, 10, 'initial max mana is 10');

  const geoMarsh = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[2], 4211);
  const shrineApproach = geoMarsh.sites.find(s => s.id === 'shrine').approach;
  state.adventure.x = shrineApproach[0];
  state.adventure.y = shrineApproach[1];

  state = command(state, { id: 'claim-kno', type: 'CLAIM_ADVENTURE_SHRINE_KNO', payload: {} }, 1000, data);

  const newManaMax = manaMax(state, data);
  assert.equal(newManaMax, 20, 'manaMax increased by 10 to 20');
  assert.equal(state.hero.mana, 12, 'hero mana increased by 10 to 12, not silently refilled to 20');
  assert.equal(validate(state, data), true, 'campaign state validates');
});

test('A02: Final region (sunken-jungle) has no next region and rejects invalid forward travel', () => {
  const finalRegion = getRegionDefinition('sunken-jungle');
  assert.equal(finalRegion.order, 12);
  assert.equal(finalRegion.nextRegionId, null, 'final region next link is null');

  let state = newCampaign(contract, data, 1000, 4212, 'sunken-jungle');
  state = command(state, { id: 'enter-jungle', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);

  // Position at exit
  state.adventure.x = finalRegion.exit.approach[0];
  state.adventure.y = finalRegion.exit.approach[1];

  // Defeat required guardian
  const geoJungle = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[11], 4212);
  const guardAnchor = geoJungle.anchors['guard-ruin'] || geoJungle.anchors['guard-mine'];
  if (guardAnchor) state.adventure.resolvedGuards.push(`${Math.floor(guardAnchor[0])},${Math.floor(guardAnchor[1])}`);

  assert.throws(() => {
    command(state, { id: 'travel-beyond', type: 'TRAVEL_REGION', payload: { targetRegionId: null } }, 1000, data);
  }, /Dominion journey is complete; final realm has no subsequent region/);
});

test('A01 & A09: Cross-region shrine and dwelling offers do not pollute or bypass other regions', () => {
  let state = newCampaign(contract, data, 1000, 4213, 'grasslands');
  state = command(state, { id: 'enter-grass', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);

  // 1. Open shrine skill offer in Grasslands
  const geoGrass = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], 4213);
  const shrineApproach = geoGrass.sites.find(s => s.id === 'shrine').approach;
  state.adventure.x = shrineApproach[0];
  state.adventure.y = shrineApproach[1];
  state = command(state, { id: 'shrine-offer-1', type: 'OFFER_ADVENTURE_SHRINE_SKILL', payload: {} }, 1000, data);

  const pendingOffer = state.hero.offers.find(o => !o.chosen && !o.declined);
  assert.ok(pendingOffer, 'skill offer generated');
  assert.equal(pendingOffer.regionId, 'grasslands', 'offer tagged with grasslands regionId');

  // 2. Clear exit guard and travel to Tundra
  const guardAnchor = geoGrass.anchors['guard-ruin'];
  state.adventure.resolvedGuards.push(`${Math.floor(guardAnchor[0])},${Math.floor(guardAnchor[1])}`);
  const grasslands = getRegionDefinition('grasslands');
  state.adventure.x = grasslands.exit.approach[0];
  state.adventure.y = grasslands.exit.approach[1];

  state = command(state, { id: 'travel-tundra', type: 'TRAVEL_REGION', payload: { targetRegionId: 'tundra' } }, 1000, data);
  assert.equal(state.adventureWorldId, 'tundra');

  // In Tundra, choose skill from the pending Grasslands shrine offer
  state = command(state, { id: 'choose-skill-1', type: 'CHOOSE_SKILL', payload: { skill: pendingOffer.choices[0] } }, 1000, data);

  // Grasslands shrine must be marked claimed in s.adventureRegions.grasslands
  assert.ok(state.adventureRegions.grasslands.claimedSites.includes('shrine'), 'grasslands shrine recorded as claimed');
  // Tundra shrine must NOT be marked claimed
  assert.ok(!state.adventure.claimedSites.includes('shrine'), 'tundra shrine remains unclaimed');

  // In Tundra, Wisdom shrine cannot be claimed if an offer is pending, but now that offer is resolved, it can be claimed
  const geoTundra = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[1], 4213);
  const tundraShrineApproach = geoTundra.sites.find(s => s.id === 'shrine').approach;
  state.adventure.x = tundraShrineApproach[0];
  state.adventure.y = tundraShrineApproach[1];
  state = command(state, { id: 'claim-tundra-wis', type: 'CLAIM_ADVENTURE_SHRINE_WISDOM', payload: {} }, 1000, data);
  assert.equal(state.hero.skills.wisdom, 1, 'tundra wisdom shrine claimed');
  assert.ok(state.adventure.claimedSites.includes('shrine'), 'tundra shrine marked claimed');

  // Dwelling isolation test:
  // Backtrack to Grasslands, generate dwelling offer, travel back to Tundra
  state.adventure.x = getRegionDefinition('tundra').entrance[0];
  state.adventure.y = getRegionDefinition('tundra').entrance[1];
  state = command(state, { id: 'travel-back-grass', type: 'TRAVEL_REGION', payload: { targetRegionId: 'grasslands' } }, 1000, data);

  const dwellingApproach = geoGrass.sites.find(s => s.id === 'dwelling').approach;
  state.adventure.x = dwellingApproach[0];
  state.adventure.y = dwellingApproach[1];
  state = command(state, { id: 'offer-dwell-1', type: 'OFFER_DWELLING', payload: { type: 'wolf' } }, 1000, data);
  assert.ok(state.dwelling, 'dwelling offer created');
  assert.equal(state.dwelling.regionId, 'grasslands');

  // Travel forward to Tundra
  state.adventure.x = grasslands.exit.approach[0];
  state.adventure.y = grasslands.exit.approach[1];
  state = command(state, { id: 'travel-fwd-tundra', type: 'TRAVEL_REGION', payload: { targetRegionId: 'tundra' } }, 1000, data);

  // While in Tundra, state.dwelling is null (or from Tundra)
  assert.equal(state.dwelling, null, 'grasslands dwelling offer not active in tundra');

  // If a dwelling offer somehow has regionId mismatch, claiming is rejected
  state.dwelling = { id: 'dwelling:dwelling:wolf', siteId: 'dwelling', type: 'wolf', count: 5, multiplier: 1, claimed: false, regionId: 'grasslands' };
  assert.throws(() => {
    command(state, { id: 'claim-mismatch', type: 'CLAIM_DWELLING', payload: {} }, 1000, data);
  }, /Dwelling offer belongs to another region/);
});

test('A07 & A08: Remote hostile stronghold rejects RETURN_TOWN and can be captured via Siege Defense', () => {
  // Region 5 (underworld) has a hostile stronghold ('Abyssal Stronghold')
  let state = newCampaign(contract, data, 1000, 4214, 'underworld');
  state = command(state, { id: 'enter-underworld', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);

  const geoUnderworld = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[4], 4214);
  const townApproach = geoUnderworld.sites.find(s => s.id === 'town').approach;
  state.adventure.x = townApproach[0];
  state.adventure.y = townApproach[1];

  // RETURN_TOWN to uncaptured hostile stronghold must throw
  assert.throws(() => {
    command(state, { id: 'return-hostile', type: 'RETURN_TOWN', payload: {} }, 1000, data);
  }, /Cannot return to an uncaptured hostile stronghold/);

  // Assault via START_ADVENTURE_DEFENSE
  state = command(state, { id: 'assault-defense', type: 'START_ADVENTURE_DEFENSE', payload: { siteId: 'town' } }, 1000, data);
  assert.ok(state.defense, 'defense session created for stronghold assault');
  assert.equal(state.defense.adventureOrigin?.siteId, 'town');

  // Simulate defense victory
  for (const enemy of state.defense.queue) {
    enemy.spawned = true;
    enemy.hp = 0;
    enemy.progress = 10;
    enemy.leaked = false;
  }
  state.defense.enemies = [...state.defense.queue];
  state.defense.clearedWaves = state.defense.waves;
  state.defense.status = 'RESOLVED';
  state.defense.pendingSettlement = true;
  state.defense.winner = 'p';

  state = command(state, { id: 'settle-stronghold', type: 'SETTLE_DEFENSE', payload: {} }, 1000, data);

  assert.equal(state.defense, null, 'defense settled');
  assert.ok(state.adventure.capturedSettlements.includes('town'), 'town captured and liberated');

  // Now that it is captured, RETURN_TOWN succeeds
  state = command(state, { id: 'return-liberated', type: 'RETURN_TOWN', payload: {} }, 1000, data);
  assert.equal(state.adventure.atTown, true, 'atTown set after returning to liberated stronghold');
});

test('A07 & A08: Tactical retreat retreats hero to origin, preserves unresolved encounter, and allows re-engaging guard', () => {
  let state = newCampaign(contract, data, 1000, 4202, 'grasslands');
  state = command(state, { id: 'enter', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], 4202);
  const guard = geo.anchors['guard-ruin'];
  const guardCell = [Math.floor(guard[0]), Math.floor(guard[1])];
  const originCell = [guardCell[0], guardCell[1] + 1];
  state.adventure.x = originCell[0];
  state.adventure.y = originCell[1];
  state.adventure.moves = 5;

  // Step onto guard tile
  state = command(state, { id: 'step-guard', type: 'MOVE', payload: { path: [guardCell] } }, 1000, data);
  assert.ok(state.adventure.pendingEncounter, 'pending encounter triggered');
  assert.equal(state.adventure.pendingEncounter.status, 'UNRESOLVED');

  // Begin encounter and complete F04 deployment before tactical retreat
  state = command(state, { id: 'begin-enc', type: 'BEGIN_ENCOUNTER', payload: {} }, 1000, data);
  assert.ok(state.battle, 'tactical battle created');
  assert.equal(state.battle.status, 'PENDING', 'F04: encounter enters PENDING deployment phase');
  state = command(state, { id: 'auto-deploy-retreat', type: 'AUTO_DEPLOY_BATTLE', payload: {} }, 1000, data);
  state = command(state, { id: 'start-deployed-retreat', type: 'START_DEPLOYED_BATTLE', payload: {} }, 1000, data);

  // Retreat with confirm
  state = command(state, { id: 'retreat-action', type: 'BATTLE', payload: { action: 'retreat', confirm: true } }, 1000, data);
  assert.equal(state.battle.outcome?.winner, 'retreat', 'battle outcome is retreat');

  // Settle battle
  state = command(state, { id: 'settle-retreat', type: 'SETTLE_BATTLE', payload: {} }, 1000, data);
  assert.equal(state.battle, null, 'battle cleared');
  assert.equal(state.adventure.pendingEncounter?.status, 'UNRESOLVED', 'pending encounter remains unresolved on retreat');
  assert.deepEqual(state.adventure.pendingEncounter?.cell, guardCell, 'pending encounter retains guard cell');
  assert.deepEqual([state.adventure.x, state.adventure.y], originCell, 'hero retreated to origin');
  assert.ok(!state.adventure.resolvedGuards.includes(`${guardCell[0]},${guardCell[1]}`), 'guard remains unresolved');

  // Can re-engage the pending encounter
  state = command(state, { id: 'begin-again', type: 'BEGIN_ENCOUNTER', payload: {} }, 1000, data);
  assert.ok(state.battle, 'can re-engage guard after retreat');
});

test('A09: Wisdom shrine at rank 3 refuses study without burning the shrine, and OFFER_ADVENTURE_SHRINE_WISDOM supports skill offers', () => {
  let state = newCampaign(contract, data, 1000, 4215, 'tundra');
  state = command(state, { id: 'enter-wis', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);
  const geoTundra = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[1], 4215);
  const shrineApproach = geoTundra.sites.find(s => s.id === 'shrine').approach;
  state.adventure.x = shrineApproach[0];
  state.adventure.y = shrineApproach[1];

  // Set hero wisdom to 3 (mastered)
  state.hero.skills.wisdom = 3;

  // Claiming when mastered throws error
  assert.throws(() => {
    command(state, { id: 'claim-max', type: 'CLAIM_ADVENTURE_SHRINE_WISDOM', payload: {} }, 1000, data);
  }, /Wisdom is already at maximum rank/);
  assert.ok(!state.adventure.claimedSites.includes('shrine'), 'shrine site was not burned/claimed');

  // Offering when mastered also throws error
  assert.throws(() => {
    command(state, { id: 'offer-max', type: 'OFFER_ADVENTURE_SHRINE_WISDOM', payload: {} }, 1000, data);
  }, /Wisdom is already at maximum rank/);
  assert.ok(!state.adventure.claimedSites.includes('shrine'), 'shrine site remains available');

  // Reset wisdom to 1
  state.hero.skills.wisdom = 1;
  // OFFER_ADVENTURE_SHRINE_WISDOM creates skill offer
  state = command(state, { id: 'offer-ok', type: 'OFFER_ADVENTURE_SHRINE_WISDOM', payload: {} }, 1000, data);
  const offer = state.hero.offers.find(o => !o.chosen && !o.declined);
  assert.ok(offer, 'wisdom offer created');
  assert.deepEqual(offer.choices, ['wisdom']);
  assert.equal(offer.source, 'adventure-shrine');

  // Choose the offer
  state = command(state, { id: 'choose-wis', type: 'CHOOSE_SKILL', payload: { skill: 'wisdom' } }, 1000, data);
  assert.equal(state.hero.skills.wisdom, 2, 'wisdom increased to 2');
  assert.ok(state.adventure.claimedSites.includes('shrine'), 'shrine marked claimed');
});

test('A01: Malformed data in adventureRegions or defense.adventureOrigin throws validation error', () => {
  let state = newCampaign(contract, data, 1000, 4216, 'underworld');
  state = command(state, { id: 'enter', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);

  // Corrupt geometryVersion in adventureRegions
  state.adventureRegions.tundra = { geometryVersion: 99 };
  assert.throws(() => validate(state, data), /Invalid Adventure geometry version in region state/);

  // Corrupt capturedSettlements in adventureRegions
  state.adventureRegions.tundra = { geometryVersion: 4, capturedSettlements: 'not-array' };
  assert.throws(() => validate(state, data), /Invalid captured settlements/);

  // Valid adventureRegions restores validation
  delete state.adventureRegions.tundra;
  assert.equal(validate(state, data), true);

  // Corrupt defense.adventureOrigin
  const site = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds.find(w => w.id === 'underworld'), state.seed).sites.find(s => s.id === 'town');
  [state.adventure.x, state.adventure.y] = site.approach;
  state = command(state, { id: 'start-def-val', type: 'START_ADVENTURE_DEFENSE', payload: { siteId: 'town' } }, 1000, data);
  state.defense.adventureOrigin.worldId = 'mars';
  assert.throws(() => validate(state, data), /Invalid defense adventure origin/);
  state.defense.adventureOrigin.worldId = 'underworld';
  assert.equal(validate(state, data), true);
});

test('A01: adoptProgress safely migrates multi-region legacy saves to geometry v4', () => {
  let state = newCampaign(contract, data, 1000, 4217, 'grasslands');
  state = command(state, { id: 'enter', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);

  // Simulate multi-region legacy save with v1 geometry
  delete state.adventure.geometryVersion;
  state.adventureRegions = {
    grasslands: structuredClone(state.adventure),
    tundra: {
      x: 7, y: 5, moves: 5,
      visited: ['7,5'],
      resolvedGuards: [],
      collectedCaches: [],
      claimedSites: [],
      capturedSettlements: []
    }
  };

  adoptProgress(state, data);
  assert.equal(state.adventure.geometryVersion, 4, 'active adventure migrated to v4');
  assert.equal(state.adventureRegions.grasslands.geometryVersion, 4, 'grasslands migrated to v4');
  assert.equal(state.adventureRegions.tundra.geometryVersion, 4, 'tundra migrated to v4');
  assert.equal(validate(state, data), true, 'migrated state validates');
});

test('A08: Backtracking to previous realm is supported from accessible settlement approach as well as entrance', () => {
  let state = newCampaign(contract, data, 1000, 4218, 'grasslands');
  state = command(state, { id: 'enter', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);

  const grasslands = getRegionDefinition('grasslands');
  const tundra = getRegionDefinition('tundra');

  // Clear guard and travel to Tundra
  const geoGrass = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], 4218);
  const guardAnchor = geoGrass.anchors['guard-ruin'];
  state.adventure.resolvedGuards.push(`${Math.floor(guardAnchor[0])},${Math.floor(guardAnchor[1])}`);
  state.adventure.x = grasslands.exit.approach[0];
  state.adventure.y = grasslands.exit.approach[1];
  state = command(state, { id: 'travel-fwd', type: 'TRAVEL_REGION', payload: { targetRegionId: 'tundra' } }, 1000, data);
  assert.equal(state.adventureWorldId, 'tundra');

  // In Tundra, move to friendly settlement approach
  const geoTundra = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[1], 4218);
  const townApproach = geoTundra.sites.find(s => s.id === 'town').approach;
  state.adventure.x = townApproach[0];
  state.adventure.y = townApproach[1];

  // Backtrack directly from settlement approach
  state = command(state, { id: 'backtrack-from-town', type: 'TRAVEL_REGION', payload: { targetRegionId: 'grasslands' } }, 1000, data);
  assert.equal(state.adventureWorldId, 'grasslands', 'successfully backtracked from friendly settlement approach');
  assert.deepEqual([state.adventure.x, state.adventure.y], grasslands.exit.approach);
});


