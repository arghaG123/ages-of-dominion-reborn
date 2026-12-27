import test from 'node:test';
import assert from 'node:assert/strict';
import data from '../src/data/reference-data.json' with { type: 'json' };
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import { rates, newCampaign, cost, command } from '../src/core/campaign.js';
import {
  plotProduction,
  constructionDurationMs,
  formatConstructionDuration,
  secondsUntilAffordable,
  scheduledRateChanges,
  incomeCapSecondsForAge,
  formatWaitDuration,
  affordabilityDetail,
} from '../src/client/kingdom-production.js';
import { kingdomAffordabilitySummary } from '../src/client/kingdom-view.js';

test('selected producer reports only its real rate, including its level', () => {
  const state = { plots: [
    { id: 'P01', type: 'lumber', level: 2 },
    { id: 'P02', type: 'lumber', level: 1 },
    { id: 'P03', type: 'farm', level: 3 },
  ] };

  const lumber = plotProduction(state, 'P01', rates);
  assert.equal(lumber.resource, 'wood');
  assert.ok(Math.abs(lumber.rate - 0.9) < 1e-12);
  const farm = plotProduction(state, 'P03', rates);
  assert.equal(farm.resource, 'food');
  assert.ok(Math.abs(farm.rate - 1.65) < 1e-12);
});

test('construction readout mirrors the duration committed by BUILD', () => {
  for (const building of ['lumber', 'quarry', 'townhall']) {
    const state = newCampaign(contract, data, 1000);
    const plot = building === 'townhall' ? state.plots.find(item => item.id === 'townhall') : state.plots.find(item => !item.type);
    const payment = cost(data, building, plot.level);
    state.resources = { ...state.resources, ...payment };
    const after = command(state, { id: 'duration-' + building, type: 'BUILD', payload: { plotId: plot.id, building } }, state.clock, data);
    const job = after.buildJobs.find(item => item.plotId === plot.id);
    assert.ok(job, building + ' should create a real construction job');
    assert.equal(job.completesAt - state.clock, constructionDurationMs(building, plot.level, payment));
  }
  assert.equal(formatConstructionDuration(3000), '3 seconds');
  assert.equal(formatConstructionDuration(3045), '3.1 seconds');
  assert.equal(formatConstructionDuration(8000), '8 seconds');
});

test('non-producing and missing sites have no production readout', () => {
  const state = { plots: [
    { id: 'P01', type: 'hall', level: 1 },
    { id: 'P02', type: null, level: 0 },
  ] };

  assert.equal(plotProduction(state, 'P01', rates), null);
  assert.equal(plotProduction(state, 'P02', rates), null);
  assert.equal(plotProduction(state, 'P99', rates), null);
});

test('secondsUntilAffordable computes Math.ceil(longestPositiveDeficit / rate) and handles already-affordable costs', () => {
  const ready = secondsUntilAffordable(
    { food: 100, wood: 50, stone: 40, gold: 10 },
    { wood: 50, stone: 30 },
    { wood: 0.45, stone: 0.35 },
  );
  assert.equal(ready.affordable, true);
  assert.equal(ready.seconds, 0);
  assert.equal(ready.capped, false);
  assert.deepEqual(ready.missingProducers, []);
  assert.deepEqual(ready.deficits, {});
  assert.equal(ready.bottleneck, null);

  // wood deficit = 10 -> ceil(10 / 0.45) = 23s; stone deficit = 14 -> ceil(14 / 0.35) = 40s
  const wait = secondsUntilAffordable(
    { food: 250, wood: 15, stone: 1 },
    { wood: 25, stone: 15 },
    { wood: 0.45, stone: 0.35 },
  );
  assert.equal(wait.affordable, false);
  assert.equal(wait.seconds, 40);
  assert.equal(wait.capped, false);
  assert.deepEqual(wait.missingProducers, []);
  assert.deepEqual(wait.deficits, { wood: 10, stone: 14 });
  assert.equal(wait.bottleneck.resource, 'stone');
  assert.equal(wait.bottleneck.seconds, 40);
  assert.equal(formatWaitDuration(wait.seconds), '40s');
  assert.equal(formatWaitDuration(125), '2m 5s');
});

test('secondsUntilAffordable identifies missing producers when rate <= 0 for a needed resource', () => {
  const missing = secondsUntilAffordable(
    { food: 50, wood: 10, stone: 0, gold: 0 },
    { wood: 25, stone: 15, gold: 10 },
    { wood: 0.45, stone: 0, gold: -0.1 },
  );
  assert.equal(missing.affordable, false);
  assert.equal(missing.seconds, Infinity);
  assert.deepEqual(missing.missingProducers, ['stone', 'gold']);
  assert.equal(missing.bottleneck.missingProducer, true);

  const state = newCampaign(contract, data, 1000);
  state.resources = { food: 100, wood: 0, stone: 0, gold: 0 };
  const summary = kingdomAffordabilitySummary(state, { wood: 25, stone: 15 }, rates);
  assert.deepEqual(summary.missingProducers, ['wood', 'stone']);
  assert.deepEqual(summary.missingBuildings, ['Lumber Camp', 'Quarry']);
  assert.match(summary.summary, /Build Lumber Camp for Wood/);
  assert.match(summary.summary, /Build Quarry for Stone/);
});

test('secondsUntilAffordable accounts for scheduled rate changes and age income caps', () => {
  // Quarry is currently absent (rate = 0), but one finishes in 3s adding 0.35 stone/s.
  // Deficit is 7 stone -> 3s wait + 7 / 0.35 (=20s) = 23s total.
  const state = newCampaign(contract, data, 10_000);
  state.resources = { food: 250, wood: 100, stone: 8, gold: 150 };
  state.buildJobs.push({ plotId: 'P01', type: 'quarry', targetLevel: 1, completesAt: 13_000 });
  const changes = scheduledRateChanges(state, state.clock);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].atSeconds, 3);
  assert.equal(changes[0].deltaRates.stone, 0.35);

  const withJob = affordabilityDetail(state, { stone: 15 }, rates, { now: 10_000 });
  assert.equal(withJob.affordable, false);
  assert.deepEqual(withJob.missingProducers, []);
  assert.equal(withJob.seconds, 23);

  // Additional lumber camp finishes at t = 4s when rate starts at 0.45/s and jumps to 0.90/s:
  // First 4s produce 1.8 wood; remaining 7.2 wood at 0.90/s takes 8s -> 12s total.
  const accelerated = secondsUntilAffordable(
    { wood: 0 },
    { wood: 9 },
    { wood: 0.45 },
    { rateChanges: [{ atSeconds: 4, deltaRates: { wood: 0.45 } }] },
  );
  assert.equal(accelerated.seconds, 12);

  // Income cap check: Age 0 cap is 8h (28800s); Age 7 cap is 3h (10800s).
  assert.equal(incomeCapSecondsForAge(0), 28800);
  assert.equal(incomeCapSecondsForAge(7), 10800);
  const withinCap = secondsUntilAffordable({ gold: 0 }, { gold: 100 }, { gold: 0.25 }, { capSeconds: 400 });
  assert.equal(withinCap.seconds, 400);
  assert.equal(withinCap.capped, false);

  const exceedsCap = secondsUntilAffordable({ gold: 0 }, { gold: 101 }, { gold: 0.25 }, { capSeconds: 400 });
  assert.equal(exceedsCap.seconds, Infinity);
  assert.equal(exceedsCap.capped, true);
  assert.equal(exceedsCap.bottleneck.capped, true);
});
