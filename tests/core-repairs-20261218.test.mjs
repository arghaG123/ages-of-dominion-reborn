import test from 'node:test';
import assert from 'node:assert/strict';
import data from '../src/data/reference-data.json' with { type: 'json' };
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import adventureWorlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import { command, newCampaign, validate } from '../src/core/campaign.js';
import {
  COMPACT_LONG_RANGE_FULL_DISTANCE,
  activeStackId,
  autoStep,
  battleGeometry,
  canShoot,
  compactShootRange,
  createDuelBattle,
  createEncounterBattle,
  createSkirmishBattle,
  createVastBattle,
  isLongRangeShot,
  legalDeploymentCells,
  shootRange,
  startBattle,
  strike,
  swapBattleReserve,
} from '../src/core/battle.js';
import { advanceDefense, createDefense, deployArmy } from '../src/core/defense.js';
import { LONG_RANGE_FULL_DISTANCE, calcDamage, unitStats } from '../src/core/mechanics.js';
import { adventureGeometryForWorld, adventureMap, routeTo } from '../src/core/navigation.js';
import { decode, encode } from '../src/core/save.js';

const fresh = (seed = 1000) => newCampaign(contract, data, 1000, seed, 'grasslands');
const act = (state, id, type, payload = {}) => command(state, { id, type, payload }, state.clock, data);

function makeArmyRoster(count = 4) {
  const templates = [
    { id: 'army-1', kind: 'role', type: 'melee', age: 0, count: 12, rank: 0, xp: 0 },
    { id: 'army-2', kind: 'role', type: 'ranged', age: 0, count: 8, rank: 1, xp: 60 },
    { id: 'army-3', kind: 'role', type: 'heavy', age: 0, count: 4, rank: 0, xp: 0 },
    { id: 'army-4', kind: 'creature', type: 'wolf', age: 0, count: 9, rank: 2, xp: 180 },
    { id: 'army-5', kind: 'creature', type: 'bandit', age: 0, count: 7, rank: 0, xp: 0 },
    { id: 'army-6', kind: 'creature', type: 'bear', age: 0, count: 5, rank: 1, xp: 60 },
    { id: 'army-7', kind: 'creature', type: 'harpy', age: 0, count: 6, rank: 0, xp: 0 },
    { id: 'army-8', kind: 'creature', type: 'golem', age: 0, count: 3, rank: 0, xp: 0 },
    { id: 'army-9', kind: 'creature', type: 'griffin', age: 0, count: 4, rank: 3, xp: 420 },
  ];
  return templates.slice(0, count);
}

function withExpandedArmy(count = 4) {
  const state = fresh();
  const plot = state.plots.find(p => p.type === null);
  plot.type = 'barracks';
  plot.level = Math.max(2, count - 2);
  state.army = makeArmyRoster(count);
  validate(state, data);
  return state;
}

test('F04: Over-capacity armies preserve reserves with full stats and support SWAP_BATTLE_RESERVE in Duel, Skirmish, and 18x12 Encounters', () => {
  // 1. 7x10 Duel with 4 stacks (board cap = 3)
  let duelState = withExpandedArmy(4);
  const directDuel = createDuelBattle(duelState, data, { deploy: true });
  assert.deepEqual(directDuel.unfielded, ['army-4']);
  assert.equal(directDuel.reserves.length, 1);
  assert.equal(directDuel.reserves[0].id, 'army-4');
  assert.equal(directDuel.reserves[0].count, 9);
  assert.equal(directDuel.reserves[0].rank, 2);
  assert.equal(directDuel.reserves[0].atk, unitStats(duelState.army[3], data).atk);

  duelState = act(duelState, 'duel-open', 'START_DUEL');
  assert.equal(duelState.battle.status, 'PENDING');
  assert.deepEqual(duelState.battle.deployment.movableIds, ['army-1', 'army-2', 'army-3']);
  assert.deepEqual(duelState.battle.unfielded, ['army-4']);
  assert.equal(duelState.battle.reserves.length, 1);

  // Place army-1 first, then swap army-4 in for army-1 -> placedIds updates cleanly
  const cell0 = legalDeploymentCells(duelState.battle, 'army-1')[0];
  duelState = act(duelState, 'duel-place-1', 'DEPLOY_BATTLE_STACK', { stackId: 'army-1', cell: cell0 });
  assert.deepEqual(duelState.battle.deployment.placedIds, ['army-1']);

  duelState = act(duelState, 'duel-swap', 'SWAP_BATTLE_RESERVE', { reserveId: 'army-4', fieldedId: 'army-1' });
  assert.deepEqual(duelState.battle.deployment.movableIds, ['army-4', 'army-2', 'army-3']);
  assert.deepEqual(duelState.battle.deployment.placedIds, []);
  assert.deepEqual(duelState.battle.unfielded, ['army-1']);
  assert.equal(duelState.battle.reserves.length, 1);
  assert.equal(duelState.battle.reserves[0].id, 'army-1');
  assert.equal(duelState.battle.reserves[0].x, undefined);
  assert.equal(duelState.battle.stacks.find(s => s.id === 'army-4')?.rank, 2);

  // Invalid swap errors do not mutate state
  assert.throws(() => act(duelState, 'duel-swap-bad-res', 'SWAP_BATTLE_RESERVE', { reserveId: 'missing', fieldedId: 'army-4' }), /Unknown reserve/);
  assert.throws(() => act(duelState, 'duel-swap-bad-fld', 'SWAP_BATTLE_RESERVE', { reserveId: 'army-1', fieldedId: 'army-1' }), /Unknown fielded/);

  // Save/load roundtrip preserves reserves and swapped roster
  duelState = decode(encode(duelState, data), data);
  assert.deepEqual(duelState.battle.deployment.movableIds, ['army-4', 'army-2', 'army-3']);
  assert.deepEqual(duelState.battle.unfielded, ['army-1']);

  // Deploy, start, auto-resolve, settle: swapped-out army-1 stays untouched in s.army!
  duelState = act(duelState, 'duel-auto-deploy', 'AUTO_DEPLOY_BATTLE');
  duelState = act(duelState, 'duel-begin', 'START_DEPLOYED_BATTLE');
  assert.throws(() => act(duelState, 'duel-swap-active', 'SWAP_BATTLE_RESERVE', { reserveId: 'army-1', fieldedId: 'army-4' }), /No deployment setup/);
  duelState = act(duelState, 'duel-auto', 'BATTLE', { action: 'auto' });
  duelState = act(duelState, 'duel-settle', 'SETTLE_BATTLE');
  const untouchedReserve = duelState.army.find(s => s.id === 'army-1');
  assert.deepEqual(untouchedReserve, makeArmyRoster(4)[0]);

  // 2. 7x10 Skirmish with 4 stacks preserves unfielded campaign ID and supports SWAP_BATTLE_RESERVE
  let skirmishState = withExpandedArmy(4);
  const directSkirmish = createSkirmishBattle(skirmishState, data);
  assert.deepEqual(directSkirmish.unfielded, ['army-4']);
  assert.equal(directSkirmish.reserves.length, 1);
  assert.equal(directSkirmish.reserves[0].campaignId, null);

  skirmishState = act(skirmishState, 'sk-open', 'START_SKIRMISH');
  skirmishState = act(skirmishState, 'sk-swap', 'SWAP_BATTLE_RESERVE', { reserveId: 'army-4', fieldedId: 'army-1' });
  assert.deepEqual(skirmishState.battle.deployment.movableIds, ['sk-p-army-4', 'sk-p-army-2', 'sk-p-army-3']);
  assert.deepEqual(skirmishState.battle.unfielded, ['army-1']);
  assert.ok(skirmishState.battle.stacks.filter(s => s.side === 'p').every(s => s.campaignId === null));

  // 3. 18x12 Encounter with 9 stacks (board cap = 8) preserves 9th stack in unfielded & reserves
  let encState = withExpandedArmy(9);
  encState = act(encState, 'enc-adv', 'ENTER_ADVENTURE');
  const world = adventureWorlds.find(w => w.id === encState.adventureWorldId);
  const geo = adventureGeometryForWorld(contract.geometry.adventure, world, encState.seed);
  const guardCell = geo.anchors['guard-cache'].map(Math.floor);
  const route = routeTo(adventureMap(geo), [encState.adventure.x, encState.adventure.y], guardCell);
  encState = act(encState, 'enc-move', 'MOVE', { path: route.cells });
  encState = act(encState, 'enc-begin', 'BEGIN_ENCOUNTER');
  assert.equal(encState.battle.deployment.movableIds.length, 8);
  assert.equal(encState.battle.unfielded.includes('army-9'), true);
  assert.equal(encState.battle.reserves.length, 1);
  assert.equal(encState.battle.reserves[0].id, 'army-9');
  assert.equal(encState.battle.reserves[0].rank, 3);

  encState = act(encState, 'enc-swap', 'SWAP_BATTLE_RESERVE', { reserveId: 'army-9', fieldedId: 'army-1' });
  assert.equal(encState.battle.deployment.movableIds.includes('army-9'), true);
  assert.equal(encState.battle.deployment.movableIds.includes('army-1'), false);
  assert.equal(encState.battle.unfielded.includes('army-1'), true);
  assert.equal(encState.battle.reserves[0].id, 'army-1');
});

test('Section 5C: Compact 7x10 ranged positioning and long-range penalty vs 18x12 scaling', () => {
  assert.equal(COMPACT_LONG_RANGE_FULL_DISTANCE, 4);
  assert.equal(LONG_RANGE_FULL_DISTANCE, 8);

  const slingerStats = unitStats({ kind: 'role', type: 'ranged', age: 0, rank: 0 }, data);
  const banditStats = unitStats({ kind: 'creature', type: 'bandit', age: 0, rank: 0 }, data);
  const droneStats = unitStats({ kind: 'creature', type: 'drone', age: 0, rank: 0 }, data);
  assert.equal(compactShootRange({ kind: 'role', type: 'ranged', rng: slingerStats.rng }), 6);
  assert.equal(compactShootRange({ kind: 'creature', type: 'bandit', rng: banditStats.rng }), 5);
  assert.equal(compactShootRange({ kind: 'creature', type: 'drone', rng: droneStats.rng }), 8);

  // Back-row allied Slinger at [1, 9] vs enemy at [5, 1] (dist 8) and [4, 2] (dist 7): cannot shoot turn 1!
  const makeCompactShooterBattle = (sx, sy, ex = 4, ey = 2) => startBattle({
    id: 'compact-range',
    positioned: true,
    rngState: 77,
    mana: 0,
    wisdom: 0,
    stacks: [
      {
        id: 'p-slinger', side: 'p', x: sx, y: sy, count: 10, maxCount: 10,
        kind: 'role', type: 'ranged', age: 0,
        atk: slingerStats.atk, def: slingerStats.def, dmin: 4, dmax: 4,
        uhp: slingerStats.hp, top: slingerStats.hp, spd: 4, rng: slingerStats.rng, shots: 14,
      },
      {
        id: 'e-bandit', side: 'e', x: ex, y: ey, count: 20, maxCount: 20,
        kind: 'creature', type: 'bandit', age: 0,
        atk: banditStats.atk, def: banditStats.def, dmin: 2, dmax: 4,
        uhp: 30, top: 30, spd: 2, rng: banditStats.rng, shots: 10,
      },
    ],
  });

  const backRow = makeCompactShooterBattle(1, 9, 4, 2);
  assert.equal(shootRange(backRow, backRow.stacks[0]), 6);
  assert.equal(shootRange(backRow, backRow.stacks[1]), 5);
  assert.equal(canShoot(backRow, backRow.stacks[0], backRow.stacks[1]), false);
  assert.throws(() => strike(backRow, 'p-slinger', 'e-bandit'), /Out of range/);
  const autoMoved = autoStep(backRow);
  assert.equal(autoMoved.log[0].type, 'move', 'Auto advances when out of compact 7x10 range instead of shooting across board');

  // At [0, 8] -> [4, 2] (dist 6): in range, AND incurs long-range penalty (6 > 4)
  const longShotBattle = makeCompactShooterBattle(0, 8, 4, 2);
  assert.equal(canShoot(longShotBattle, longShotBattle.stacks[0], longShotBattle.stacks[1]), true);
  assert.equal(isLongRangeShot(longShotBattle, longShotBattle.stacks[0], longShotBattle.stacks[1]), true);
  const longShotResult = strike(longShotBattle, 'p-slinger', 'e-bandit');
  assert.equal(longShotResult.log[0].longRange, true);

  // At [2, 6] (Tactics 3 row) -> [4, 2] (dist 4): full damage (4 <= 4)
  const fullShotBattle = makeCompactShooterBattle(2, 6, 4, 2);
  assert.equal(isLongRangeShot(fullShotBattle, fullShotBattle.stacks[0], fullShotBattle.stacks[1]), false);
  const fullShotResult = strike(fullShotBattle, 'p-slinger', 'e-bandit');
  assert.equal(fullShotResult.log[0].longRange, false);
  assert.equal(longShotResult.log[0].damage, Math.round(fullShotResult.log[0].damage * 0.5));

  // Verify 18x12 arena preserves full scaled range (18) and LONG_RANGE_FULL_DISTANCE = 8
  const vast = createVastBattle({
    id: 'vast-range',
    rngState: 77,
    stacks: [
      { ...backRow.stacks[0], x: 1, y: 5 },
      { ...backRow.stacks[1], x: 15, y: 5 },
    ],
  });
  assert.equal(battleGeometry(vast).cols, 18);
  assert.equal(shootRange(vast, vast.stacks[0]), 18);
  assert.equal(shootRange(vast, vast.stacks[1]), 14);
  assert.equal(canShoot(vast, vast.stacks[0], vast.stacks[1]), true);
  assert.equal(isLongRangeShot(vast, vast.stacks[0], vast.stacks[1]), true);
});

test('Section 5C: Defense deployed ranged units use original compact lane range (6 * 0.45 = 2.7)', () => {
  const base = fresh();
  const slinger = base.army[1];
  const session = deployArmy(createDefense(base, data, { practice: 'siege', waves: 1, phase: 'place' }), slinger, 'D1');
  assert.equal(session.armies[slinger.id].range, 2.7);

  // Bandit = 5 * 0.45 = 2.25; Drone = 8 * 0.45 = 3.6
  const banditSession = deployArmy(createDefense(base, data, { practice: 'siege', waves: 1, phase: 'place' }), {
    id: 'c-bandit', kind: 'creature', type: 'bandit', age: 0, count: 5, rank: 0, xp: 0,
  }, 'D2');
  assert.equal(banditSession.armies['c-bandit'].range, 2.25);
  const droneSession = deployArmy(createDefense(base, data, { practice: 'siege', waves: 1, phase: 'place' }), {
    id: 'c-drone', kind: 'creature', type: 'drone', age: 0, count: 5, rank: 0, xp: 0,
  }, 'D3');
  assert.equal(droneSession.armies['c-drone'].range, 3.6);

  // Verify deployed Slinger at D1 [1.4, 12.4] does NOT shoot an enemy at lane index 28 [6, 0] (dist ~13.2 > 2.7)
  const activeSession = { ...structuredClone(session), status: 'ACTIVE', phase: 'wave' };
  const farEnemy = activeSession.queue[0];
  farEnemy.spawned = true;
  farEnemy.progress = activeSession.laneLength - 2; // far near gate [6, 1]
  farEnemy.speed = 0;
  farEnemy.hp = 500;
  activeSession.enemies = [structuredClone(farEnemy)];
  activeSession.armies[slinger.id].cooldown = 0;
  const afterFarTick = advanceDefense(activeSession, 1 / 60);
  assert.equal(afterFarTick.queue[0].hp, 500, 'Enemy at far gate is outside 2.7 lane range');
});

test('F09: Tutorial step 6 does not advance on opening Duel/Encounter/Skirmish setup, only on Begin or tactical action', () => {
  for (const mode of ['skirmish', 'duel', 'encounter']) {
    let state = fresh();
    state.tutorial.step = 6;
    if (mode === 'skirmish') {
      state = act(state, 'open-sk', 'START_SKIRMISH');
    } else if (mode === 'duel') {
      state = act(state, 'open-duel', 'START_DUEL');
    } else {
      state = act(state, 'adv-enter', 'ENTER_ADVENTURE');
      const world = adventureWorlds.find(w => w.id === state.adventureWorldId);
      const geo = adventureGeometryForWorld(contract.geometry.adventure, world, state.seed);
      const guardCell = geo.anchors['guard-cache'].map(Math.floor);
      const route = routeTo(adventureMap(geo), [state.adventure.x, state.adventure.y], guardCell);
      state = act(state, 'adv-move', 'MOVE', { path: route.cells });
      state.tutorial.step = 6;
      state = act(state, 'open-enc', 'BEGIN_ENCOUNTER');
    }
    assert.equal(state.battle.status, 'PENDING');
    assert.equal(state.tutorial.step, 6, `${mode}: opening deployment setup must not advance step 6`);

    state = act(state, `${mode}-deploy`, 'AUTO_DEPLOY_BATTLE');
    assert.equal(state.tutorial.step, 6, `${mode}: deploying units before Begin must not advance step 6`);

    const cancelled = act(state, `${mode}-cancel`, 'CANCEL_BATTLE_SETUP');
    assert.equal(cancelled.battle, null);
    assert.equal(cancelled.tutorial.step, 6, `${mode}: canceling deployment leaves step at 6`);

    // Reopen, deploy, and Begin -> advances 6 -> 7
    let reopened = state;
    reopened = act(reopened, `${mode}-begin`, 'START_DEPLOYED_BATTLE');
    assert.equal(reopened.tutorial.step, 7, `${mode}: Begin advances tutorial step 6 -> 7`);
  }

  // Also verify BATTLE action directly advances step 6 -> 7 (e.g. Challenge battle)
  let challenge = fresh();
  challenge.tutorial.step = 6;
  challenge = act(challenge, 'ch-start', 'START_CHALLENGE', { seed: 42, code: 'f09-check' });
  assert.equal(challenge.tutorial.step, 6, 'opening challenge battle before tactical action stays at step 6');
  challenge = act(challenge, 'ch-act', 'BATTLE', { action: 'defend', stackId: activeStackId(challenge.battle) });
  assert.equal(challenge.tutorial.step, 7, 'tactical BATTLE command advances step 6 -> 7');
});

test('Journey C bug fix: END_DAY succeeds with Logistics 3 + Future Q3 boots (dailyMoves = 29)', () => {
  let state = fresh();
  state = act(state, 'enter-adv', 'ENTER_ADVENTURE');
  state.age = 7;
  state.hero.skills.logistics = 3;
  state.hero.equip.boots = { id: 'future-boots-q3', kind: 'gear', slot: 'boots', age: 7, quality: 3 };
  const afterEndDay = act(state, 'end-day-max-moves', 'END_DAY');
  assert.equal(afterEndDay.adventure.moves, 29, '8 base + 3 logistics + 18 Future Q3 boots = 29 moves');
  assert.equal(afterEndDay.adventureRegions[afterEndDay.adventureWorldId].moves, 29);
});
