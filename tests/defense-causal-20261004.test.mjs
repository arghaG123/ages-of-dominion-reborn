import test from 'node:test';
import assert from 'node:assert/strict';
import data from '../src/data/reference-data.json' with { type: 'json' };
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import { command, newCampaign } from '../src/core/campaign.js';
import { advanceDefense, beginDefenseWave, createDefense, placeTower } from '../src/core/defense.js';

const fresh = () => newCampaign(contract, data, 1_700_000_000_000, 123456789);
const act = (state, id, type, payload, now) => command(state, { id, type, payload }, now ?? state.clock, data);

function play(session, seconds = 120) {
  let current = session;
  let hits = 0;
  const hp = new Map(current.queue.map(enemy => [enemy.id, enemy.hp]));
  let steps = 0;
  while ((current.status === 'PREP' || current.status === 'ACTIVE') && steps < seconds * 4) {
    if (current.status === 'PREP' || current.phase === 'place') current = beginDefenseWave(current);
    current = advanceDefense(current, 0.25, { speed: 1 });
    for (const enemy of current.queue) {
      const before = hp.get(enemy.id);
      if (before != null && enemy.hp < before && !enemy.leaked) hits += 1;
      hp.set(enemy.id, enemy.hp);
    }
    steps += 1;
  }
  return { session: current, hits };
}

// R03 update: START_SIEGE starts in PREP (phase: 'place') with towers unplaced; placing towers (without hero/army) then starting the wave still exercises starter tower fire and undeployed siege loss.
test('starter towers fire inside their range and an undeployed siege still loses', () => {
  let state = act(fresh(), 'siege', 'START_SIEGE');
  state = act(state, 'place-0', 'DEPLOY_DEFENSE_TOWER', { towerId: state.towers[0].id, siteId: 'D1' });
  state = act(state, 'place-1', 'DEPLOY_DEFENSE_TOWER', { towerId: state.towers[1].id, siteId: 'D2' });
  state = act(state, 'begin', 'BEGIN_DEFENSE_WAVE');
  const played = play(state.defense, 240);
  assert.ok(played.hits > 0, 'towers never damaged an attacker');
  assert.equal(played.session.status, 'RESOLVED');
  assert.equal(played.session.winner, 'e');
  assert.equal(played.session.clearedWaves, 0);
  assert.ok(played.session.core <= 0);
});

test('grouped archers do not freeze outside a dead tower', () => {
  const session = createDefense(fresh(), data, { practice: 'siege', waves: 1 });
  session.towers.forEach(tower => { tower.hp = 0; });
  for (const enemy of session.queue) {
    enemy.role = 'archer';
    enemy.hp = 40;
    enemy.spawned = true;
    enemy.progress = 0.4;
    enemy.spawnAt = 0;
    enemy.leaked = false;
    enemy.attackCooldown = 0;
  }
  session.enemies = session.queue.map(enemy => ({ ...enemy }));
  let next = session;
  for (let step = 0; step < 8; step++) next = advanceDefense(next, 0.25);
  assert.ok(next.queue.every(enemy => enemy.progress > 1.2 || enemy.leaked));
});

test('a workshop and a splash tower make the starter siege winnable', () => {
  let now = 1_700_000_000_000;
  let state = fresh();
  let n = 0;
  const go = (type, payload, delay = 0) => {
    now += delay;
    state = command(state, { id: `prep-${n++}`, type, payload }, now, data);
  };
  const empty = () => state.plots.find(plot => plot.type == null).id;
  go('BUILD', { plotId: empty(), building: 'lumber' });
  go('BUILD', { plotId: empty(), building: 'farm' });
  go('BUILD', { plotId: empty(), building: 'quarry' });
  go('BUILD', { plotId: empty(), building: 'barracks' }, 8000);
  for (let i = 0; i < 40 && !state.towers.some(tower => tower.fam === 'splash'); i++) {
    const workshop = state.plots.find(plot => plot.type === 'workshop');
    if (!workshop && state.resources.wood >= 70 && state.resources.stone >= 95) go('BUILD', { plotId: empty(), building: 'workshop' }, 1000);
    else if (workshop?.level >= 1 && state.resources.wood >= 80 && state.resources.stone >= 90 && state.resources.gold >= 45) go('BUY_TOWER', { family: 'splash' }, 1000);
    else go('END_DAY', {}, 15000);
  }
  assert.ok(state.towers.some(tower => tower.fam === 'splash'));
  go('START_SIEGE', {});
  state.towers.forEach((tower, idx) => go('DEPLOY_DEFENSE_TOWER', { towerId: tower.id, siteId: `D${idx + 1}` }));
  go('DEPLOY_DEFENSE', {});
  go('DEPLOY_ARMY', { stackId: 'army-1' });
  go('BEGIN_DEFENSE_WAVE', {});
  const played = play(state.defense, 160);
  assert.equal(played.session.status, 'RESOLVED');
  assert.equal(played.session.winner, 'p');
  assert.ok(played.session.clearedWaves >= 3);
  assert.ok(played.session.towers.find(tower => tower.fam === 'splash').hp > 0);
});

test('leaking an enemy in wave 0 still advances to between-wave place, wave 1, and resolves without softlock', () => {
  let session = createDefense(fresh(), data, { practice: 'siege', waves: 2, phase: 'place' });
  session.core = 500;
  for (const enemy of session.queue) {
    if (enemy.wave === 0) {
      enemy.speed = 60;
      enemy.damage = 1;
    } else {
      enemy.hp = 10;
      enemy.damage = 1;
    }
  }
  session = beginDefenseWave(session);
  let steps = 0;
  while (session.status === 'ACTIVE' && session.phase === 'wave' && steps < 200) {
    session = advanceDefense(session, 0.25, { speed: 1 });
    steps += 1;
  }
  assert.equal(session.status, 'ACTIVE');
  assert.equal(session.phase, 'place', 'wave 0 resolution with leak enters between-wave placement');
  assert.equal(session.resolvedWaves, 1);
  assert.equal(session.clearedWaves, 0, 'leaked wave 0 is not counted as a clean clear');
  assert.ok(session.core > 0 && session.core < 500);
  assert.equal(session.queue.some(enemy => enemy.wave === 1 && enemy.spawned), false);

  // Place a strong tower between waves so wave 1 clears cleanly and resolves the defense
  session = placeTower(session, session.towers[0].id, 'D1');
  session.towers[0].dmg = 500;
  session.towers[0].rate = 10;
  session.towers[0].rng = 30;
  session = beginDefenseWave(session);
  steps = 0;
  while (session.status === 'ACTIVE' && steps < 200) {
    if (session.phase === 'place') session = beginDefenseWave(session);
    session = advanceDefense(session, 0.25, { speed: 1 });
    steps += 1;
  }
  assert.equal(session.status, 'RESOLVED');
  assert.equal(session.winner, 'p');
  assert.equal(session.resolvedWaves, 2);
  assert.equal(session.clearedWaves, 1, 'only the zero-leak wave 1 increments clearedWaves');
  assert.ok(session.queue.some(enemy => enemy.wave === 1 && enemy.spawned));
});
