import test from 'node:test';
import assert from 'node:assert/strict';
import data from '../src/data/reference-data.json' with { type: 'json' };
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import worlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import { adventureGeometryForWorld } from '../src/core/navigation.js';
import { command, newCampaign } from '../src/core/campaign.js';
import { advanceDefense, beginDefenseWave, createDefense, deployArmy, deployHero, defenseMarkers, defensePreparationMarkers, validateDefense } from '../src/core/defense.js';
import { activeStackId, createDuelBattle, playOut } from '../src/core/battle.js';
import { completeSkirmishDeployment } from './battle-deployment-helpers-20261022.mjs';

const fresh = () => newCampaign(contract, data, 1000);
const act = (state, id, type, payload, now = 1000) => command(state, { id, type, payload }, now, data);

// F04/R05 update: START_DUEL enters PENDING deployment with seeded previewDuelPack and passEnemyTurns runs upon START_DEPLOYED_BATTLE.
test('battle startup passes an opening enemy turn before returning player controls', () => {
  const host = newCampaign(contract, data, 1000, 2);
  const previewed = act(host, 'duel-preview', 'PREVIEW_DUEL');
  const raw = createDuelBattle(previewed, data, { pack: previewed.war.duelOffer });
  const rawActiveId = activeStackId(raw);
  assert.equal(raw.stacks.find(stack => stack.id === rawActiveId)?.side, 'e', 'seed 2 reproduces enemy initiative');

  let started = act(previewed, 'duel-start-enemy-first', 'START_DUEL');
  assert.equal(started.battle.status, 'PENDING');
  started = act(started, 'duel-auto-deploy', 'AUTO_DEPLOY_BATTLE');
  started = act(started, 'duel-begin', 'START_DEPLOYED_BATTLE');
  const activeId = activeStackId(started.battle);
  assert.equal(started.battle.stacks.find(stack => stack.id === activeId)?.side, 'p', 'the opening enemy action resolves before the player receives control');
  assert.ok(started.battle.log.length > 0, 'the opening enemy action is recorded in the battle log');
});

// F04/R03/R05 update: START_DUEL uses PENDING deployment, seeded previewDuelPack, and power-scaled gold+food payout; START_SIEGE/START_ENDLESS start in PREP placement.
test('the five war options start, and skirmish and challenge leave campaign gold alone', () => {
  const host = fresh();
  const snapshot = structuredClone(host);
  let skirmish = completeSkirmishDeployment(host, data, 'skirmish');
  skirmish = act(skirmish, 'skirmish-auto', 'BATTLE', { action: 'auto' });
  skirmish = act(skirmish, 'skirmish-settle', 'SETTLE_BATTLE');
  assert.equal(skirmish.resources.gold, snapshot.resources.gold);
  assert.equal(skirmish.hero.xp, snapshot.hero.xp);
  assert.deepEqual(skirmish.army.map(stack => stack.count), snapshot.army.map(stack => stack.count));

  let challengeA = act(fresh(), 'challenge-a', 'START_CHALLENGE', { seed: 99, code: 'valley' });
  let challengeB = act(fresh(), 'challenge-b', 'START_CHALLENGE', { seed: 99, code: 'valley' });
  const resolvedA = playOut(challengeA.battle);
  const resolvedB = playOut(challengeB.battle);
  assert.equal(resolvedA.outcome.winner, resolvedB.outcome.winner);
  const before = structuredClone(challengeA);
  challengeA.battle = resolvedA;
  challengeA = act(challengeA, 'challenge-settle', 'SETTLE_BATTLE');
  assert.equal(challengeA.resources.gold, 150);
  assert.equal(challengeA.story.flags['challenge:challenge-valley'], undefined);
  assert.deepEqual(challengeA.story, before.story);
  assert.deepEqual(challengeA.hero, before.hero);
  assert.deepEqual(challengeA.quests, before.quests);
  assert.deepEqual(challengeA.army, before.army);
  assert.equal(challengeA.rngState, before.rngState);
  assert.equal(challengeA.practice.challenges[resolvedA.id].winner, resolvedA.outcome.winner);

  let duel = act(fresh(), 'duel', 'START_DUEL');
  assert.equal(duel.battle.practice, 'campaign');
  assert.equal(duel.battle.status, 'PENDING');
  const expectedReward = structuredClone(duel.war.duelOffer.reward);
  duel = act(duel, 'duel-deploy', 'AUTO_DEPLOY_BATTLE');
  duel = act(duel, 'duel-begin', 'START_DEPLOYED_BATTLE');
  duel = act(duel, 'duel-auto', 'BATTLE', { action: 'auto' });
  const winner = duel.battle.outcome.winner;
  duel = act(duel, 'duel-settle', 'SETTLE_BATTLE');
  assert.equal(duel.battle, null);
  assert.equal(duel.war.duelOffer, null, 'duel offer clears on completion');
  if (winner === 'p') {
    assert.equal(duel.resources.gold, 150 + expectedReward.gold);
    assert.equal(duel.resources.food, 250 + expectedReward.food);
  }
  assert.throws(() => act(duel, 'duel-again', 'SETTLE_BATTLE'), /No pending battle result/);

  const siege = act(fresh(), 'siege', 'START_SIEGE');
  assert.equal(siege.defense.practice, 'siege');
  assert.equal(siege.defense.status, 'PREP');
  assert.equal(siege.defense.phase, 'place');
  const endless = act(fresh(), 'endless', 'START_ENDLESS');
  assert.equal(endless.defense.practice, 'endless');
  assert.equal(endless.defense.status, 'PREP');
  assert.equal(endless.defense.waves, 3);
});

test('defense preparation previews owned towers on the same pads used at session start', () => {
  const state = fresh();
  const prepared = defensePreparationMarkers(state, data);
  const session = createDefense(state, data, { practice: 'siege', waves: 5 });
  assert.deepEqual(prepared.towers.map(tower => ({ id: tower.id, fam: tower.fam, at: tower.at })), session.towers.map(tower => ({ id: tower.id, fam: tower.fam, at: [tower.x, tower.y] })));
  assert.deepEqual(prepared.enemies, []);
  assert.equal(prepared.hero, null);
  assert.equal(prepared.army, null);
});

// R03 update: Siege and Endless start in PREP (phase: 'place'); BEGIN_DEFENSE_WAVE starts the wave before ticking DEFENSE.
test('defense pause stores no attack, 2x takes twice the steps, and hero deployment is free', () => {
  let state = act(fresh(), 'siege', 'START_SIEGE');
  assert.equal(state.defense.status, 'PREP');
  state = act(state, 'begin-wave', 'BEGIN_DEFENSE_WAVE');
  assert.equal(state.defense.status, 'ACTIVE');
  const paused = act(state, 'pause', 'DEFENSE', { dt: 1, paused: true });
  assert.equal(paused.defense.time, 0);
  assert.equal(paused.defense.core, state.defense.core);
  const one = act(state, 'one', 'DEFENSE', { dt: 1 / 60, speed: 1 });
  const two = act(state, 'two', 'DEFENSE', { dt: 1 / 60, speed: 2 });
  assert.equal(one.defense.steps, 1);
  assert.equal(two.defense.steps, 2);
  const gold = state.resources.gold;
  state = act(state, 'deploy', 'DEPLOY_DEFENSE');
  assert.equal(state.resources.gold, gold);
  assert.equal(state.defense.heroDeployed, true);
  assert.throws(() => act(state, 'deploy-again', 'DEPLOY_DEFENSE'), /already deployed/);
});

test('changing Endless speed while paused preserves the pause until Resume is chosen', () => {
  let state = act(fresh(), 'endless', 'START_ENDLESS');
  state = act(state, 'begin-wave', 'BEGIN_DEFENSE_WAVE');
  state = act(state, 'pause', 'DEFENSE', { dt: 0, paused: true });
  state = act(state, 'speed', 'DEFENSE', { dt: 0, paused: state.defense.paused, speed: 2 });
  assert.equal(state.defense.paused, true, 'speed selection does not silently resume the wave');
  assert.equal(state.defense.speed, 2);
  state = act(state, 'resume', 'DEFENSE', { dt: 0, paused: false });
  assert.equal(state.defense.paused, false, 'only the Resume control starts the wave');
  assert.equal(state.defense.speed, 2);
});

test('a leaked attacker damages the core once and a cleared siege wave pays one early call', () => {
  const session = createDefense(fresh(), data, { practice: 'siege', waves: 1 });
  session.towers = [];
  session.queue = [{
    id: 'leak', role: 'brute', boss: false, wave: 0, spawned: false, hp: 50, damage: 7, speed: 1000,
    spawnAt: 0, progress: 0, slowUntil: 0, slowFraction: 0, leaked: false,
    attackCooldown: 0, telegraphId: null, buffUntil: 0,
  }];
  const leaked = advanceDefense(session, 0.25);
  assert.equal(leaked.core, session.core - (7 * 3 + 20));
  const again = advanceDefense(leaked, 0.25);
  assert.equal(again.core, leaked.core);

  let state = act(fresh(), 'siege', 'START_SIEGE');
  state = act(state, 'place-t1', 'DEPLOY_DEFENSE_TOWER', { towerId: state.towers[0].id, siteId: 'D1' });
  state = act(state, 'place-t2', 'DEPLOY_DEFENSE_TOWER', { towerId: state.towers[1].id, siteId: 'D2' });
  state = act(state, 'begin-wave', 'BEGIN_DEFENSE_WAVE');
  state.defense.towers.forEach(tower => { tower.dmg = 500; tower.rate = 10; tower.rng = 30; });
  state.defense.queue.forEach(enemy => { if (enemy.wave === 0) enemy.hp = 1; });
  for (let n = 0; n < 40 && state.defense.clearedWaves < 1; n++) state = act(state, `step-${n}`, 'DEFENSE', { dt: 0.25, speed: 2 });
  assert.ok(state.defense.clearedWaves >= 1);
  const before = state.resources.gold;
  state = act(state, 'call', 'EARLY_CALL');
  assert.equal(state.resources.gold, before + 25);
  assert.throws(() => act(state, 'call-again', 'EARLY_CALL'), /eligible/);
});

test('defense saves reject corruption and endless keeps extending without a victory payout', () => {
  const base = fresh();
  const defense = createDefense(base, data, { practice: 'siege', waves: 3 });
  validateDefense(defense);
  const corruptions = [
    [session => { session.time = -1; }, /time/],
    [session => { session.queue = 'corrupt'; }, /queue/],
    [session => { session.towers[0].dmg = -10; }, /damage/],
    [session => { session.queue = []; }, /queue/],
    [session => { session.status = 'RESOLVED'; session.pendingSettlement = true; session.winner = 'p'; }, /victory/],
  ];
  for (const [edit, message] of corruptions) {
    const session = structuredClone(defense);
    edit(session);
    assert.throws(() => validateDefense(session), message);
    const hosted = structuredClone(base);
    hosted.defense = session;
    const gold = hosted.resources.gold;
    assert.throws(() => act(hosted, 'bad-defense', 'DEFENSE', { dt: 1 / 60 }), message);
    assert.equal(hosted.resources.gold, gold);
    assert.equal(hosted.revision, base.revision);
  }

  let endless = createDefense(base, data, { practice: 'endless', waves: 3 });
  endless.towers = [];
  endless = deployHero(endless, 9);
  const identity = { damage: endless.heroDamage, at: endless.heroAt, rng: endless.rngState };
  const clear = session => {
    for (const enemy of session.queue) if (!enemy.spawned) { enemy.hp = 0; enemy.spawnAt = 0; }
    return advanceDefense(session, 1 / 60);
  };
  endless = clear(endless);
  assert.equal(endless.waves, 6);
  assert.equal(endless.extensions, 1);
  assert.equal(endless.status, 'ACTIVE');
  endless = clear(endless);
  assert.equal(endless.waves, 9);
  assert.equal(endless.extensions, 2);
  assert.equal(endless.status, 'ACTIVE');
  assert.equal(endless.winner, undefined);
  assert.equal(endless.heroDeployed, true);
  assert.equal(endless.heroDamage, identity.damage);
  assert.equal(endless.heroAt, identity.at);
  assert.notEqual(endless.rngState, identity.rng);
  const reloaded = JSON.parse(JSON.stringify(endless));
  validateDefense(reloaded);
  const extended = clear(reloaded);
  assert.equal(extended.waves, 12);
  assert.equal(extended.extensions, 3);
  assert.equal(extended.heroDeployed, true);

  let campaign = act(fresh(), 'endless-loss', 'START_ENDLESS');
  campaign = act(campaign, 'endless-begin', 'BEGIN_DEFENSE_WAVE');
  const gold = campaign.resources.gold;
  campaign.defense.towers.forEach(tower => { tower.rate = 0; });
  campaign.defense.core = 1;
  for (const enemy of campaign.defense.queue) { enemy.spawnAt = 0; enemy.speed = 1000; enemy.damage = 50; }
  campaign = act(campaign, 'endless-tick', 'DEFENSE', { dt: 0.25 });
  assert.equal(campaign.defense.winner, 'e');
  campaign = act(campaign, 'endless-settle', 'SETTLE_DEFENSE');
  assert.equal(campaign.defense, null);
  assert.equal(campaign.resources.gold, gold);
  const record = Object.entries(campaign.story.flags).find(([key]) => key.startsWith('endless:'));
  assert.equal(typeof record?.[1], 'number');
});

test('final-wave boss, army deploy, entry targeting and role shots are distinct', () => {
  const base = fresh();
  const siege = createDefense(base, data, { practice: 'siege', waves: 2 });
  const bosses = siege.queue.filter(enemy => enemy.boss);
  assert.equal(bosses.length, 1);
  assert.equal(bosses[0].wave, 1);
  assert.ok(bosses[0].hp > siege.queue.find(enemy => !enemy.boss && enemy.wave === 1).hp * 3);
  assert.ok(siege.queue.some(enemy => enemy.role === 'brute'));
  assert.ok(siege.queue.some(enemy => enemy.role === 'runner'));

  let state = act(base, 'siege', 'START_SIEGE');
  const gold = state.resources.gold;
  const stackId = state.army[0].id;
  state = act(state, 'army', 'DEPLOY_ARMY', { stackId });
  assert.equal(state.resources.gold, gold);
  assert.equal(state.defense.armyDeployed, true);
  assert.equal(state.defense.army.stackId, stackId);
  assert.throws(() => act(state, 'army-again', 'DEPLOY_ARMY', { stackId }), /already deployed/);

  const session = createDefense(base, data, { practice: 'siege', waves: 1 });
  session.towers.forEach(tower => { tower.dmg = 0; tower.rate = 0; });
  for (const enemy of session.queue) { enemy.spawnAt = 999; enemy.spawned = false; enemy.progress = 0; }
  const archer = session.queue.find(enemy => enemy.role === 'archer');
  assert.ok(archer);
  archer.spawnAt = 0;
  archer.progress = 0.5;
  archer.spawned = true;
  archer.hp = 40;
  archer.attackCooldown = 0;
  session.enemies = session.queue.filter(enemy => enemy.spawned);
  const beforeHp = session.towers.reduce((sum, tower) => sum + tower.hp, 0);
  let stepped = session;
  for (let n = 0; n < 120; n++) stepped = advanceDefense(stepped, 1 / 60);
  const afterHp = stepped.towers.reduce((sum, tower) => sum + tower.hp, 0);
  assert.ok(afterHp < beforeHp);
  assert.ok(defenseMarkers(stepped).projectiles.length >= 0);
  assert.ok(stepped.towers.every(tower => tower.fam));

  const preEntry = createDefense(base, data, { practice: 'siege', waves: 1 });
  for (const enemy of preEntry.queue) { enemy.spawned = false; enemy.spawnAt = 999; enemy.progress = 0; enemy.hp = 1; }
  const runner = preEntry.queue.find(enemy => enemy.role === 'runner');
  runner.spawned = true;
  runner.spawnAt = 0;
  runner.progress = 0.1;
  runner.hp = 1000;
  preEntry.enemies = preEntry.queue.filter(enemy => enemy.spawned);
  preEntry.towers.forEach(tower => { tower.dmg = 500; tower.rate = 20; tower.rng = 30; tower.cooldown = 0; });
  const held = advanceDefense(preEntry, 1 / 60);
  assert.equal(held.queue.find(enemy => enemy.id === runner.id).hp, 1000);
});

test('retreat from Siege, Adventure Siege, and Endless exits cleanly without leaking rewards', () => {
  // 1. War Siege retreat: requires confirm, pays no victory gold/food/loot/XP, clears defense.
  let siege = act(fresh(), 'siege-start', 'START_SIEGE');
  siege = act(siege, 'siege-begin', 'BEGIN_DEFENSE_WAVE');
  siege = act(siege, 'siege-pause', 'DEFENSE', { dt: 0, paused: true });
  const beforeGold = siege.resources.gold;
  const beforeFood = siege.resources.food;
  const beforeXp = siege.hero.xp;
  const beforeInv = siege.inventory.length;
  assert.throws(() => act(siege, 'siege-retreat-unconfirmed', 'RETREAT_DEFENSE', {}), /confirmed/);
  siege = act(siege, 'siege-retreat', 'RETREAT_DEFENSE', { confirm: true });
  assert.equal(siege.defense.status, 'RESOLVED');
  assert.equal(siege.defense.winner, 'retreat');
  assert.equal(siege.defense.pendingSettlement, true);
  validateDefense(siege.defense);
  siege = act(siege, 'siege-settle', 'SETTLE_DEFENSE');
  assert.equal(siege.defense, null);
  assert.equal(siege.resources.gold, beforeGold);
  assert.equal(siege.resources.food, beforeFood);
  assert.equal(siege.hero.xp, beforeXp);
  assert.equal(siege.inventory.length, beforeInv);
  assert.throws(() => act(siege, 'siege-double-settle', 'SETTLE_DEFENSE'), /No pending defense result/);

  // 2. Endless retreat: records clearedWaves, exits cleanly, leaves gold unchanged.
  let endless = act(fresh(), 'endless-start', 'START_ENDLESS');
  const endlessGold = endless.resources.gold;
  endless = act(endless, 'endless-retreat', 'RETREAT_DEFENSE', { confirm: true });
  assert.equal(endless.defense.winner, 'retreat');
  const endlessId = endless.defense.id;
  endless = act(endless, 'endless-settle', 'SETTLE_DEFENSE');
  assert.equal(endless.defense, null);
  assert.equal(endless.resources.gold, endlessGold);
  assert.equal(endless.story.flags[`endless:${endlessId}`], 0);

  // 3. Adventure Siege retreat: returns to Adventure without capturing hostile settlement or paying loot.
  let adv = newCampaign(contract, data, 1000, 4202, 'underworld');
  adv = act(adv, 'adv-enter', 'ENTER_ADVENTURE');
  const geom = adventureGeometryForWorld(contract.geometry.adventure, worlds.find(w => w.id === adv.adventureWorldId), adv.seed);
  [adv.adventure.x, adv.adventure.y] = geom.sites.find(site => site.id === 'town').approach;
  const beforeCaptured = [...(adv.adventure.capturedSettlements || [])];
  adv = act(adv, 'adv-siege', 'START_ADVENTURE_DEFENSE', { siteId: 'town' });
  assert.ok(adv.defense?.adventureOrigin);
  adv = act(adv, 'adv-retreat', 'RETREAT_DEFENSE', { confirm: true });
  adv = act(adv, 'adv-settle', 'SETTLE_DEFENSE');
  assert.equal(adv.defense, null);
  assert.deepEqual(adv.adventure.capturedSettlements, beforeCaptured);
  assert.equal(adv.resources.gold, 150);
});

test('defenseMarkers exposes enemy maxHp and visible tower projectile trajectories/impacts', () => {
  const session = createDefense(fresh(), data, { practice: 'siege', waves: 1 });
  const target = session.queue[0];
  target.spawned = true;
  target.progress = 2.0;
  target.spawnAt = 0;
  session.enemies = [target];
  session.towers[0].cooldown = 0;
  session.towers[0].rng = 20;
  const stepped = advanceDefense(session, 0.25);
  const markers = defenseMarkers(stepped);
  assert.ok(markers.enemies.every(enemy => Number.isFinite(enemy.maxHp) && enemy.maxHp >= enemy.hp));
  assert.ok(markers.projectiles.length > 0, 'fired tower projectile remains visible across a 0.25s step');
  assert.ok(markers.projectiles.every(shot => Array.isArray(shot.from) && Array.isArray(shot.to) && Number.isFinite(shot.progress)));
});


