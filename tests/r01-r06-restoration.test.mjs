import test from 'node:test';
import assert from 'node:assert/strict';
import data from '../src/data/reference-data.json' with { type: 'json' };
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import worlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import {
  HERO_BANNERS,
  advance,
  chapterEchoes,
  command,
  newCampaign,
  previewRegionSiteEvent,
  resolveChapterText,
  validate,
} from '../src/core/campaign.js';
import { knownBattleSpellIds, playOut } from '../src/core/battle.js';
import { adventureGeometryForWorld, adventureMap, routeTo } from '../src/core/navigation.js';
import { AGE_MILESTONES, recruitCost, stackReinforceCost } from '../src/core/rules.js';
import { checksum, decode, encode } from '../src/core/save.js';

const fresh = (seed = 123456789, world = 'grasslands', options = {}) =>
  newCampaign(contract, data, 1_700_000_000_000, seed, world, options);

let txCounter = 0;
const act = (state, type, payload = {}, now = state.clock) =>
  command(state, { id: `r-tx-${++txCounter}`, type, payload }, now, data);

const finishBuild = state => advance(state, state.buildJobs[0].completesAt, data);

function makeResolvedDefense(state, winner = 'p') {
  const next = structuredClone(state);
  for (const enemy of next.defense.queue) {
    enemy.spawned = true;
    enemy.hp = 0;
    enemy.progress = 10;
    enemy.leaked = false;
  }
  next.defense.enemies = [...next.defense.queue];
  next.defense.clearedWaves = next.defense.waves;
  next.defense.status = 'RESOLVED';
  next.defense.pendingSettlement = true;
  next.defense.winner = winner;
  return next;
}

test('F04: BEGIN_ENCOUNTER enters PENDING deployment and CANCEL_BATTLE_SETUP preserves unresolved guard and travel', () => {
  let state = act(fresh(4202), 'ENTER_ADVENTURE');
  const geo = adventureGeometryForWorld(contract.geometry.adventure, worlds[0], state.seed);
  const map = adventureMap(geo);
  const guardCell = geo.anchors['guard-ruin'].map(Math.floor);
  const route = routeTo(map, [state.adventure.x, state.adventure.y], guardCell);
  let cursor = 0;
  while (cursor < route.cells.length) {
    if (state.adventure.moves < 3) state = act(state, 'END_DAY');
    const step = route.cells[cursor];
    state = act(state, 'MOVE', { path: [step] });
    cursor += 1;
  }
  const movesBefore = state.adventure.moves;
  const pendingBefore = structuredClone(state.adventure.pendingEncounter);

  state = act(state, 'BEGIN_ENCOUNTER');
  assert.equal(state.battle.status, 'PENDING');
  assert.ok(state.battle.deployment.movableIds.length > 0);

  state = act(state, 'CANCEL_BATTLE_SETUP');
  assert.equal(state.battle, null);
  assert.equal(state.adventure.moves, movesBefore);
  assert.deepEqual(state.adventure.pendingEncounter, pendingBefore);

  state = act(state, 'BEGIN_ENCOUNTER');
  state = act(state, 'AUTO_DEPLOY_BATTLE');
  state = act(state, 'START_DEPLOYED_BATTLE');
  assert.equal(state.battle.status, 'ACTIVE');
});

test('F05 & R01: RECRUIT rank-0 matching/new/reinforce, REINFORCE_STACK on Veterans/creatures, and DISBAND_STACK with empty army recovery', () => {
  let state = act(fresh(), 'BUILD', { plotId: 'P01', building: 'barracks' });
  state = finishBuild(state);
  state.resources = { food: 5000, wood: 5000, stone: 5000, gold: 5000 };

  // Make starter melee stack rank 1 (Veteran) — RECRUIT must NOT merge into ranked stacks.
  state.army[0].xp = 60;
  state.army[0].rank = 1;
  const meleeCost = recruitCost(data, 'melee', 0);
  const foodBefore = state.resources.food;
  state = act(state, 'RECRUIT', { role: 'melee' });
  assert.equal(state.army.length, 3);
  assert.equal(state.army[0].count, 12);
  assert.equal(state.army[2].rank, 0);
  assert.equal(state.army[2].count, 5);
  assert.equal(foodBefore - state.resources.food, meleeCost.food);

  // mode: 'new' creates another stack when barracks capacity allows (level 1 -> 3 slots, so build to level 2 first)
  state = act(state, 'BUILD', { plotId: 'P01', building: 'barracks' });
  state = finishBuild(state);
  state = act(state, 'RECRUIT', { role: 'melee', mode: 'new' });
  assert.equal(state.army.length, 4);
  const secondRank0Id = state.army[3].id;

  // mode: 'reinforce' with explicit stackId reinforces that specific rank-0 stack
  state = act(state, 'RECRUIT', { role: 'melee', mode: 'reinforce', stackId: secondRank0Id });
  assert.equal(state.army[3].count, 10);
  assert.equal(state.army[2].count, 5);

  // REINFORCE_STACK works on ranked Veterans and creatures, preserving identity/rank/xp
  const vetBefore = structuredClone(state.army[0]);
  const vetCost = stackReinforceCost(data, vetBefore);
  const goldBeforeVet = state.resources.gold;
  state = act(state, 'REINFORCE_STACK', { stackId: vetBefore.id });
  assert.equal(state.army[0].count, vetBefore.count + 5);
  assert.equal(state.army[0].rank, 1);
  assert.equal(state.army[0].xp, 60);
  assert.equal(goldBeforeVet - state.resources.gold, vetCost.gold);

  // Upgrade Barracks to level 3 (capacity 5) and add a creature stack and reinforce it
  state = act(state, 'BUILD', { plotId: 'P01', building: 'barracks' });
  state = finishBuild(state);
  state.army.push({ id: 'creature-wolf', kind: 'creature', type: 'wolf', age: 0, count: 5, rank: 0, xp: 0 });
  const wolfCost = stackReinforceCost(data, state.army.at(-1));
  const goldBeforeWolf = state.resources.gold;
  state = act(state, 'REINFORCE_STACK', { stackId: 'creature-wolf' });
  assert.equal(state.army.at(-1).count, 10);
  assert.equal(goldBeforeWolf - state.resources.gold, wolfCost.gold);

  // DISBAND_STACK blocked during battle/defense, requires confirm === true, and allows empty s.army recovery
  let inDefense = act(structuredClone(state), 'START_SIEGE');
  assert.throws(() => act(inDefense, 'DISBAND_STACK', { stackId: 'creature-wolf', confirm: true }), /Defense result is pending|battle or defense/);
  assert.throws(() => act(state, 'DISBAND_STACK', { stackId: 'creature-wolf' }), /confirmed/);

  while (state.army.length > 0) {
    state = act(state, 'DISBAND_STACK', { stackId: state.army[0].id, confirm: true });
  }
  assert.deepEqual(state.army, []);
  assert.equal(validate(state, data), true);
  state = act(state, 'RECRUIT', { role: 'ranged' });
  assert.equal(state.army.length, 1);
});

test('R02: START_DEFENSE_SKIRMISH isolates mana, rejects early call, settles without campaign mutation, and rejects forged practice', () => {
  let state = fresh();
  state.age = 2;
  state.hero.mana = 5; // Below 40 campaign blast cost, proving skirmish uses local session mana!
  const snapshot = structuredClone(state);

  state = act(state, 'START_DEFENSE_SKIRMISH');
  assert.equal(state.defense.practice, 'skirmish');
  assert.equal(state.defense.waves, 4);
  assert.equal(state.defense.difficulty, 1 + 0.3 * 2);
  assert.equal(state.defense.status, 'PREP');
  assert.equal(state.defense.phase, 'place');

  // Also works via START_SKIRMISH { mode: 'defense' }
  let viaSkirmish = act(fresh(), 'START_SKIRMISH', { mode: 'defense' });
  assert.equal(viaSkirmish.defense.practice, 'skirmish');

  state = act(state, 'AUTO_PLACE_DEFENSE');
  state = act(state, 'BEGIN_DEFENSE_WAVE');
  // Force wave 0 cleared so EARLY_CALL would otherwise be eligible on siege
  state.defense.queue.forEach(enemy => {
    if (enemy.wave === 0) {
      enemy.spawned = true;
      enemy.hp = 0;
      enemy.leaked = false;
    }
  });
  state.defense.enemies = state.defense.queue.filter(e => e.spawned);
  state.defense.clearedWaves = 1;
  assert.throws(() => act(state, 'EARLY_CALL'), /unavailable in skirmish/);

  // DEFENSE_CAST spends local defense heroMana, never s.hero.mana
  const sessionManaBefore = state.defense.heroMana;
  state = act(state, 'DEFENSE_CAST', { x: 4, y: 4 });
  assert.equal(state.defense.heroMana, sessionManaBefore - 40);
  assert.equal(state.hero.mana, snapshot.hero.mana);

  // Forged practice flag on a real siege must be rejected by validate()
  const forged = act(fresh(), 'START_SIEGE');
  forged.defense.practice = 'skirmish';
  assert.throws(() => validate(forged, data), /Forged/);

  // Resolve skirmish and settle: zero campaign mutations
  state = makeResolvedDefense(state, 'p');
  state.defense.towers.forEach(t => { t.xp = 250; });
  Object.values(state.defense.armies).forEach(a => { a.xp = 250; a.hp = 0; });
  state = act(state, 'SETTLE_DEFENSE');
  assert.equal(state.defense, null);
  assert.deepEqual(state.resources, snapshot.resources);
  assert.deepEqual(state.army, snapshot.army);
  assert.deepEqual(state.towers, snapshot.towers);
  assert.equal(state.hero.xp, snapshot.hero.xp);
  assert.deepEqual(state.inventory, snapshot.inventory);
  assert.deepEqual(state.story, snapshot.story);
  assert.deepEqual(state.campaign, snapshot.campaign);
});

test('R03: BUY_TOWER allows duplicate families, defense placement/pickup/reposition works, and multi-stack settlement protects reserves', () => {
  let state = act(fresh(), 'BUILD', { plotId: 'P01', building: 'workshop' });
  state = finishBuild(state);
  state.resources = { food: 5000, wood: 5000, stone: 5000, gold: 5000 };

  // Can buy a duplicate arrow tower up to towerCapacity (2 + 1 = 3)
  state = act(state, 'BUY_TOWER', { family: 'arrow' });
  assert.equal(state.towers.filter(t => t.fam === 'arrow').length, 2);
  assert.throws(() => act(state, 'BUY_TOWER', { family: 'splash' }), /Workshop capacity/);

  // START_SIEGE begins in PREP with towers unplaced
  state = act(state, 'START_SIEGE');
  assert.equal(state.defense.status, 'PREP');
  assert.equal(state.defense.phase, 'place');
  assert.ok(state.defense.towers.every(t => t.placed === false));

  // Deploy towers, hero, and only army-1 (leaving army-2 as unplaced reserve!)
  state = act(state, 'DEPLOY_DEFENSE_TOWER', { towerId: state.towers[0].id, siteId: 'D1' });
  state = act(state, 'DEPLOY_DEFENSE_TOWER', { towerId: state.towers[1].id, siteId: 'D2' });
  state = act(state, 'DEPLOY_DEFENSE_HERO', { siteId: 'D3' });
  state = act(state, 'DEPLOY_DEFENSE_STACK', { stackId: 'army-1', siteId: 'D4' });
  state = act(state, 'REPOSITION_DEFENSE_PIECE', { kind: 'army', id: 'army-1', siteId: 'D5' });
  assert.equal(state.defense.armies['army-1'].siteId, 'D5');

  // Pickup tower and re-place it
  state = act(state, 'PICKUP_DEFENSE_PIECE', { kind: 'tower', id: state.towers[1].id });
  assert.equal(state.defense.towers.find(t => t.id === state.towers[1].id).placed, false);
  state = act(state, 'DEPLOY_DEFENSE_TOWER', { towerId: state.towers[1].id, siteId: 'D6' });

  state = act(state, 'BEGIN_DEFENSE_WAVE');
  assert.equal(state.defense.status, 'ACTIVE');

  // Give army-1 losses + XP and tower-1 XP, keep army-2 unplaced reserve
  state.defense.armies['army-1'].hp = state.defense.armies['army-1'].unitHp * 4;
  state.defense.armies['army-1'].xp = 80;
  state.defense.towers[0].xp = 70;
  const reserveBefore = structuredClone(state.army[1]);
  state = makeResolvedDefense(state, 'p');
  state = act(state, 'SETTLE_DEFENSE');

  assert.equal(state.army[0].count, 4);
  assert.equal(state.army[0].xp, 80);
  assert.equal(state.army[0].rank, 1);
  assert.deepEqual(state.army[1], reserveBefore, 'unplaced reserve must remain completely untouched');
  assert.equal(state.towers[0].xp, 70);
  assert.equal(state.towers[0].rank, 1);
  assert.equal(state.campaign.cleared, 1);
});

test('R04: CLAIM_MILESTONE pays AGE_MILESTONES atomically once and migrates legacy flag-only saves safely', () => {
  let state = fresh();
  state.age = 2;
  const before = structuredClone(state.resources);
  state = act(state, 'CLAIM_MILESTONE', { age: 1 });
  assert.equal(state.resources.gold, before.gold + AGE_MILESTONES[1].gold);
  assert.equal(state.resources.stone, before.stone + AGE_MILESTONES[1].stone);
  assert.equal(state.story.milestones[1], true);
  assert.equal(state.story.milestonePaid[1], true);
  assert.throws(() => act(state, 'CLAIM_MILESTONE', { age: 1 }), /already claimed/);

  // Corrupt milestonePaid fails validation
  const bad = structuredClone(state);
  bad.story.milestonePaid = 'corrupt';
  assert.throws(() => validate(bad, data), /Invalid milestone payment/);

  // Legacy flag-only save: no auto-pay on decode, one-time unpaid payout allowed
  const legacyRaw = fresh();
  legacyRaw.age = 1;
  legacyRaw.story.milestones = { '0': true, '1': true };
  delete legacyRaw.story.milestonePaid;
  const payload = JSON.stringify(legacyRaw);
  const envelope = JSON.stringify({ schema: 1, payload, checksum: checksum(payload) });
  const loaded = decode(envelope, data);
  assert.equal(loaded.resources.gold, 150, 'must not auto-pay on load');
  assert.deepEqual(loaded.story.milestonePaid, {});
  const claimed = act(loaded, 'CLAIM_MILESTONE', { age: 1 });
  assert.equal(claimed.resources.gold, 150 + AGE_MILESTONES[1].gold);
  assert.equal(claimed.story.milestonePaid[1], true);
});

test('R05 & R06: Optional spell learning, seeded Duel payout, Siege scaling, Commander identity, and Exploration events', () => {
  // 1. Optional spell learning: default false leaves standard spellbook; true restricts to [cls.spell, 'arrow'] + LEARN_SPELL
  const standard = fresh();
  assert.equal(standard.originalSpellLearning, false);
  assert.equal(standard.hero.spells, undefined);

  let spellLearn = act(fresh(), 'SET_ORIGINAL_SPELL_LEARNING', { enabled: true });
  spellLearn = act(spellLearn, 'SET_CLASS', { class: 'mage' });
  assert.deepEqual(spellLearn.hero.spells, ['bolt', 'arrow']);
  spellLearn.resources.gold = 1000;
  spellLearn = act(spellLearn, 'OFFER_SPELL');
  const offeredId = spellLearn.hero.spellOffer.spellId;
  assert.ok(offeredId && !['bolt', 'arrow'].includes(offeredId));
  assert.ok(data.SPELLS[offeredId].lv <= 1);
  // Reload does not reroll offer
  const reloadedSpell = decode(encode(spellLearn, data), data);
  assert.equal(reloadedSpell.hero.spellOffer.spellId, offeredId);
  spellLearn = act(reloadedSpell, 'LEARN_SPELL', { spellId: offeredId });
  assert.equal(spellLearn.resources.gold, 800);
  assert.ok(spellLearn.hero.spells.includes(offeredId));

  // Verify battle enforces learned spell list
  let battleState = act(spellLearn, 'START_DUEL');
  const knownInBattle = knownBattleSpellIds(battleState.battle);
  assert.deepEqual(knownInBattle, ['bolt', 'arrow', offeredId]);

  // 2. Duel preview/cancel stability + power-scaled gold & food reward
  const duelOffer = structuredClone(battleState.war.duelOffer);
  battleState = act(battleState, 'CANCEL_BATTLE_SETUP');
  assert.deepEqual(battleState.war.duelOffer, duelOffer);
  battleState = act(battleState, 'START_DUEL');
  battleState = act(battleState, 'AUTO_DEPLOY_BATTLE');
  battleState = act(battleState, 'START_DEPLOYED_BATTLE');
  battleState.battle = playOut(battleState.battle);
  if (battleState.battle.outcome.winner === 'p') {
    const gBefore = battleState.resources.gold;
    const fBefore = battleState.resources.food;
    battleState = act(battleState, 'SETTLE_BATTLE');
    assert.equal(battleState.resources.gold, gBefore + Math.round(140 * duelOffer.power));
    assert.equal(battleState.resources.food, fBefore + Math.round(90 * duelOffer.power));
    assert.equal(battleState.war.duelOffer, null);
  }

  // 3. Siege waves & difficulty scaling + campaign.cleared + rivalStats
  let siegeState = fresh();
  siegeState.age = 2;
  siegeState.campaign.cleared = 3;
  siegeState = act(siegeState, 'START_SIEGE');
  assert.equal(siegeState.defense.waves, 5 + 2);
  assert.ok(Math.abs(siegeState.defense.difficulty - (1 + 0.35 * 2 + 0.1 * 3)) < 1e-9);
  assert.equal(siegeState.defense.boss, true);
  assert.ok(siegeState.defense.queue.some(e => e.boss && e.wave === 6));
  siegeState = makeResolvedDefense(siegeState, 'p');
  siegeState = act(siegeState, 'SETTLE_DEFENSE');
  assert.equal(siegeState.campaign.cleared, 4);

  // 4. Commander identity + Chapter IV dynamic resolution
  let idState = fresh();
  assert.throws(() => act(idState, 'SET_HERO_NAME', { name: '<script>' }), /Invalid hero name/);
  assert.throws(() => act(idState, 'SET_HERO_NAME', { name: '   ' }), /Invalid hero name/);
  assert.throws(() => act(idState, 'SET_HERO_NAME', { name: 'X'.repeat(25) }), /Invalid hero name/);
  idState = act(idState, 'SET_HERO_NAME', { name: '  Aurelia   Vance  ' });
  assert.equal(idState.hero.name, 'Aurelia Vance');
  assert.throws(() => act(idState, 'SET_HERO_BANNER', { banner: 'bad-crest' }), /Invalid hero banner/);
  idState = act(idState, 'SET_HERO_BANNER', { banner: HERO_BANNERS[2] });
  assert.equal(idState.hero.banner, HERO_BANNERS[2]);
  idState = act(idState, 'CHOOSE_RIVAL', { name: 'Malakor the Flayed' });
  idState.age = 3;
  idState.story.flags.generous = true;
  const ch4 = resolveChapterText(idState, data, 3);
  assert.match(ch4, /Malakor the Flayed: “You arrive late, Aurelia Vance\./);
  assert.match(chapterEchoes(3, idState.story.flags), /remember the fire/);

  // 5. Exploration decisions: find seeds for smith, refugees, battlefield and verify no reroll on cancel/reload
  const findSeedForEvent = targetKind => {
    for (let seed = 1; seed < 200; seed++) {
      let s = act(fresh(seed), 'ENTER_ADVENTURE');
      const ev = previewRegionSiteEvent(s, data);
      if (ev.kind === targetKind) {
        const ruin = adventureGeometryForWorld(contract.geometry.adventure, worlds[0], s.seed).sites.find(site => site.id === 'ruin');
        s.adventure.x = ruin.approach[0];
        s.adventure.y = ruin.approach[1];
        return s;
      }
    }
    throw new Error(`No seed found for ${targetKind}`);
  };

  let smithState = findSeedForEvent('smith');
  smithState = act(smithState, 'EXPLORE_SITE_EVENT', { choice: 'preview' });
  assert.equal(smithState.adventure.siteEvent.kind, 'smith');
  smithState = act(smithState, 'EXPLORE_SITE_EVENT', { choice: 'cancel' });
  smithState = decode(encode(smithState, data), data);
  assert.equal(smithState.adventure.siteEvent.resolved, false);
  const goldPreSmith = smithState.resources.gold;
  smithState = act(smithState, 'EXPLORE_SITE_EVENT', { choice: 'pay' });
  assert.equal(smithState.resources.gold, goldPreSmith - 150);
  assert.ok(smithState.army.every(st => st.xp === 25));
  assert.throws(() => act(smithState, 'EXPLORE_SITE_EVENT', { choice: 'pay' }), /already resolved/);

  let refState = findSeedForEvent('refugees');
  refState.story.flags.generous = true;
  refState = act(refState, 'BUILD', { plotId: 'P01', building: 'barracks' });
  refState = finishBuild(refState);
  refState = act(refState, 'EXPLORE_SITE_EVENT', { choice: 'feed' });
  assert.equal(refState.resources.food, 250 - 80);
  assert.equal(refState.army.length, 3);
  assert.equal(refState.army[2].count, 5);

  let bfState = findSeedForEvent('battlefield');
  bfState = act(bfState, 'EXPLORE_SITE_EVENT', { choice: 'salvage' });
  assert.equal(bfState.inventory.length, 1);

  // Town resupply pays once per region without refilling moves/mana
  let resupplyState = act(fresh(), 'ENTER_ADVENTURE');
  const geoTown = adventureGeometryForWorld(contract.geometry.adventure, worlds[0], resupplyState.seed).sites.find(s => s.id === 'town').approach;
  resupplyState.adventure.x = geoTown[0];
  resupplyState.adventure.y = geoTown[1];
  resupplyState.adventure.moves = 2;
  resupplyState.hero.mana = 3;
  resupplyState = act(resupplyState, 'RESUPPLY_TOWN');
  assert.equal(resupplyState.resources.gold, 150 + 60);
  assert.equal(resupplyState.adventure.moves, 2);
  assert.equal(resupplyState.hero.mana, 3);
  assert.throws(() => act(resupplyState, 'RESUPPLY_TOWN'), /already claimed/);
});

test('F09: Out-of-order completed buildings reconcile tutorial steps without softlocking', () => {
  let state = fresh();
  // Build farm, quarry, and barracks before lumber
  state = act(state, 'BUILD', { plotId: 'P01', building: 'farm' });
  state = act(state, 'BUILD', { plotId: 'P02', building: 'quarry' });
  state = act(state, 'BUILD', { plotId: 'P03', building: 'barracks' });
  state = advance(state, Math.max(...state.buildJobs.map(j => j.completesAt)), data);
  assert.equal(state.tutorial.step, 0);

  // Now build lumber -> step advances from 0 -> 1, and reconciles completed farm, quarry, barracks -> step 4!
  state = act(state, 'BUILD', { plotId: 'P04', building: 'lumber' });
  assert.equal(state.tutorial.step, 4);
});
