import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';

import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import data from '../src/data/reference-data.json' with { type: 'json' };
import adventureWorlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import { newCampaign, command, advanceReported, effectiveClockNow } from '../src/core/campaign.js';
import { encode, decode, checksum } from '../src/core/save.js';
import { adventureGeometryForWorld, adventureMap, routeTo } from '../src/core/navigation.js';
import { validateDescriptor, challengeDescriptor } from '../src/core/challenge.js';
import { parseChallenge } from '../src/client/choices.js';
import { createChallengeBattle, startBattle, strike, validateBattle, playOut } from '../src/core/battle.js';

let seq = 0;
function act(state, type, payload = {}, now = state.clock) {
  seq += 1;
  return command(state, { id: `r7-${seq}`, type, payload }, now, data);
}

function makeTreasureState(seed = 2) {
  let s = newCampaign(contract, data, 1_700_000_000_000, seed, 'grasslands');
  s = act(s, 'SET_CLASS', { class: 'mage' });
  s = act(s, 'TUTORIAL_SKIP');
  s.story.flags.enteredValley = true;
  s.resources.gold = 1200;
  s = act(s, 'ENTER_ADVENTURE');
  const geo = adventureGeometryForWorld(
    contract.geometry.adventure,
    adventureWorlds.find(w => w.id === 'grasslands'),
    seed,
  );
  const ruin = geo.sites.find(x => x.id === 'ruin');
  const route = routeTo(adventureMap(geo), [s.adventure.x, s.adventure.y], ruin.approach);
  return act(s, 'MOVE', { path: route.cells });
}

test('effectiveClockNow preserves monotonic guard, handles rollback, and catches up exactly once', () => {
  const baseTime = 1_800_000_000_000;
  let s = newCampaign(contract, data, baseTime, 42, 'grasslands');
  s = act(s, 'SET_CLASS', { class: 'mage' });
  s = act(s, 'BUILD', { plotId: 'P04', building: 'lumber' }, baseTime);
  assert.equal(s.buildJobs.length, 1);
  const job = s.buildJobs[0];
  const completesAt = job.completesAt;
  assert.ok(completesAt > baseTime);

  // Direct command() monotonic guard remains strictly intact!
  assert.throws(() => command(s, { id: 'rev-1', type: 'TUTORIAL_SKIP', payload: {} }, baseTime - 1, data), /Invalid transaction\/time/);
  assert.throws(() => effectiveClockNow(-1, s), /Invalid time/);
  assert.throws(() => effectiveClockNow(Number.NaN, s), /Invalid time/);
  assert.throws(() => effectiveClockNow(Number.POSITIVE_INFINITY, s), /Invalid time/);

  // Simulated rollback / future-dated save: wallNow is 20h behind state.clock
  const behindWall = baseTime - 20 * 3600_000;
  const effBehind = effectiveClockNow(behindWall, s);
  assert.equal(effBehind, s.clock);

  const catchBehind = advanceReported(s, effBehind, data);
  assert.equal(catchBehind.report.elapsedMs, 0);
  assert.equal(catchBehind.report.creditedMs, 0);
  assert.equal(catchBehind.report.completed.length, 0);
  assert.equal(catchBehind.state.buildJobs.length, 1);

  // Normal action succeeds via effectiveClockNow without backdating clock or completing job early
  const skipped = command(s, { id: 'skip-behind', type: 'TUTORIAL_SKIP', payload: {} }, effBehind, data);
  assert.equal(skipped.tutorial.skipped, true);
  assert.equal(skipped.clock, s.clock);
  assert.equal(skipped.revision, s.revision + 1);
  assert.equal(skipped.buildJobs.length, 1);

  // Exact boundary: wallNow === state.clock
  assert.equal(effectiveClockNow(skipped.clock, skipped), skipped.clock);
  const atBoundary = advanceReported(skipped, effectiveClockNow(skipped.clock, skipped), data);
  assert.equal(atBoundary.report.creditedMs, 0);
  assert.equal(atBoundary.report.completed.length, 0);

  // Wall clock moves halfway to job completion: credits exact elapsed, job still active
  const halfway = Math.floor((skipped.clock + completesAt) / 2);
  assert.equal(effectiveClockNow(halfway, skipped), halfway);
  const midReport = advanceReported(skipped, halfway, data);
  assert.equal(midReport.report.elapsedMs, halfway - skipped.clock);
  assert.equal(midReport.report.completed.length, 0);
  assert.equal(midReport.state.buildJobs.length, 1);

  // Wall clock reaches completesAt: job completes exactly once, exact remaining time credited
  const doneReport = advanceReported(midReport.state, completesAt, data);
  assert.equal(doneReport.report.elapsedMs, completesAt - halfway);
  assert.equal(doneReport.report.completed.length, 1);
  assert.equal(doneReport.state.buildJobs.length, 0);
  assert.equal(doneReport.state.plots.find(p => p.id === 'P04').level, 1);

  // Repeat at same timestamp grants nothing twice
  const repeatReport = advanceReported(doneReport.state, completesAt, data);
  assert.equal(repeatReport.report.elapsedMs, 0);
  assert.equal(repeatReport.report.creditedMs, 0);
  assert.equal(repeatReport.report.completed.length, 0);
});

test('treasure validation rejects quality 0/3, future-age gear in Stone, and conflicting active/archived region state', () => {
  const s = makeTreasureState(2);
  assert.equal(s.adventure.siteEvent.kind, 'treasure');
  assert.equal(s.adventure.siteEvent.treasureGold, 243);
  assert.ok([1, 2].includes(s.adventure.siteEvent.treasureGear.quality));
  assert.equal(s.adventure.siteEvent.treasureGear.age, 0);

  const mutateBoth = fn => {
    const copy = structuredClone(s);
    fn(copy.adventure.siteEvent);
    fn(copy.adventureRegions.grasslands.siteEvent);
    return copy;
  };

  for (const [label, fn] of [
    ['quality 0', ev => { ev.treasureGear.quality = 0; }],
    ['quality 3', ev => { ev.treasureGear.quality = 3; }],
    ['future age 7 in Stone', ev => { ev.treasureGear.age = 7; }],
    ['bronze age 1 in Stone', ev => { ev.treasureGear.age = 1; }],
  ]) {
    const bad = mutateBoth(fn);
    assert.throws(() => encode(bad, data), /Invalid site event/, `encode must reject ${label}`);
    const payload = JSON.stringify(bad);
    const envelope = JSON.stringify({ schema: 1, payload, checksum: checksum(payload) });
    assert.throws(() => decode(envelope, data), /Invalid site event/, `decode must reject ${label}`);
  }

  // Conflicting active vs archived region state rejected in both encode and decode
  const conflictEv = structuredClone(s);
  conflictEv.adventureRegions.grasslands.siteEvent.treasureGold += 1;
  conflictEv.adventureRegions.grasslands.siteEvent.treasureBreakdown.base += 1;
  conflictEv.adventureRegions.grasslands.siteEvent.treasureBreakdown.total += 1;
  assert.throws(() => encode(conflictEv, data), /Conflicting active and archived region state/);
  const cPayload = JSON.stringify(conflictEv);
  assert.throws(
    () => decode(JSON.stringify({ schema: 1, payload: cPayload, checksum: checksum(cPayload) }), data),
    /Conflicting active and archived region state/,
  );

  // Older-age treasure remains valid after advancing age (e.g. Stone treasure in Bronze/Iron)
  const aged = structuredClone(s);
  aged.age = 2;
  const agedEncoded = encode(aged, data);
  const agedDecoded = decode(agedEncoded, data);
  assert.equal(agedDecoded.adventure.siteEvent.treasureGear.age, 0);

  // Reordered JSON keys inside identical siteEvent must NOT trigger a false conflict
  const reordered = structuredClone(s);
  const origEv = reordered.adventureRegions.grasslands.siteEvent;
  reordered.adventureRegions.grasslands.siteEvent = Object.fromEntries(
    Object.entries(origEv).reverse().map(([k, v]) => (
      v && typeof v === 'object' && !Array.isArray(v)
        ? [k, Object.fromEntries(Object.entries(v).reverse())]
        : [k, v]
    )),
  );
  const reorderedDecoded = decode(encode(reordered, data), data);
  assert.equal(reorderedDecoded.adventure.siteEvent.treasureGold, 243);
});

test('main.js uses effectiveClockNow for commands, catchUp, timers, resets wall-paced lifecycle timers on replaceLive, and displays clock-skew notice on future import', () => {
  const main = fs.readFileSync(path.resolve('src/client/main.js'), 'utf8');
  assert.match(main, /effectiveClockNow\(Date\.now\(\), state\)/);
  assert.match(main, /effectiveClockNow\(now, state\)/);
  assert.match(main, /wallNow < state\.clock \? state\.clock : wallNow/);
  assert.match(main, /if \(wallNow < durableAt\) durableAt = 0;/);
  assert.match(main, /if \(wallNow < uiAt\) uiAt = 0;/);
  assert.match(main, /wallNow - durableAt >= 2000/);
  assert.match(main, /durableAt = wallNow;/);
  assert.match(main, /wallNow - uiAt >= 1000 && now - uiAt >= 1000/);
  assert.match(main, /uiAt = wallNow;/);
  assert.match(main, /durableAt = 0;\r?\n\s*uiAt = 0;\r?\n\s*replacementPending = false;/);
  assert.match(main, /ahead of your device clock/);
  assert.match(main, /offline income and timed jobs pause until your clock catches up/);
  assert.match(main, /next = validateDescriptor\(parsed\)/);
});

test('challenge label validation rejects script tags, punctuation, whitespace-only, and padded labels across descriptor, UI parser, and battle factory', () => {
  for (const okLabel of ['a', 'valley', 'valley-1', 'valley_2', 'Valley Run 1']) {
    assert.ok(validateDescriptor({ schema: 1, scenarioId: 'duel-v1', seed: 42, label: okLabel }).descriptor);
    assert.equal(challengeDescriptor(42, okLabel).label, okLabel);
    assert.equal(parseChallenge('42', okLabel).code, okLabel);
    assert.equal(createChallengeBattle(42, okLabel).challenge.label, okLabel);
  }
  for (const badLabel of ['', '   ', ' lead', 'trail ', 'bad label !!! <script>', 'a/b', 'a\\b', 'line\nbreak', 'x'.repeat(65)]) {
    assert.ok(validateDescriptor({ schema: 1, scenarioId: 'duel-v1', seed: 42, label: badLabel }).error, `validateDescriptor must reject ${JSON.stringify(badLabel)}`);
    assert.throws(() => challengeDescriptor(42, badLabel), /Scenario code/);
    assert.throws(() => createChallengeBattle(42, badLabel), /Invalid challenge/);
    assert.ok(parseChallenge('42', badLabel).error, `parseChallenge must reject ${JSON.stringify(badLabel)}`);
  }
  const validDesc = challengeDescriptor(42, 'alpha-1');
  assert.ok(validateDescriptor({ ...validDesc, integrity: checksum(JSON.stringify(validDesc)) }).descriptor);
  assert.match(validateDescriptor({ ...validDesc, integrity: 'bad-checksum' }).error, /integrity/i);
  assert.match(validateDescriptor({ ...validDesc, integrity: 12345 }).error, /integrity/i);
  assert.match(validateDescriptor({ ...validDesc, extra: 'injected' }).error, /Unsupported challenge/i);
});

test('practice battles (skirmish and challenge) report outcome.reward=false on victory and validateBattle enforces it', () => {
  const makePair = practice => startBattle({
    id: `reward-${practice}`,
    positioned: true,
    practice,
    rngState: 7,
    mana: 0,
    wisdom: 0,
    stacks: [
      { id: 'p', side: 'p', x: 1, y: 3, count: 10, maxCount: 10, atk: 10, def: 5, dmin: 10, dmax: 10, uhp: 10, top: 10, spd: 8, rng: 0, shots: 0, fly: 0, kind: 'role', type: 'melee', age: 0 },
      { id: 'e', side: 'e', x: 2, y: 3, count: 1, maxCount: 1, atk: 1, def: 0, dmin: 1, dmax: 1, uhp: 1, top: 1, spd: 1, rng: 0, shots: 0, fly: 0, kind: 'creature', type: 'wolf', age: 0 },
    ],
  });

  // Campaign victory -> reward: true; tampering to false fails validateBattle
  const campWin = strike(makePair('campaign'), 'p', 'e', { forceMelee: true });
  assert.equal(campWin.status, 'RESOLVED');
  assert.equal(campWin.outcome.winner, 'p');
  assert.equal(campWin.outcome.reward, true);
  assert.equal(validateBattle(campWin), true);
  const badCamp = structuredClone(campWin);
  badCamp.outcome.reward = false;
  assert.throws(() => validateBattle(badCamp), /Corrupt settlement/);

  // Skirmish & challenge victories -> reward: false; tampering to true fails validateBattle
  for (const practice of ['skirmish', 'challenge']) {
    const won = strike(makePair(practice), 'p', 'e', { forceMelee: true });
    assert.equal(won.status, 'RESOLVED');
    assert.equal(won.outcome.winner, 'p');
    assert.equal(won.outcome.practice, practice);
    assert.equal(won.outcome.reward, false);
    assert.equal(validateBattle(won), true);
    const bad = structuredClone(won);
    bad.outcome.reward = true;
    assert.throws(() => validateBattle(bad), /Corrupt settlement/);
    for (const nonBool of [undefined, null, 1, 'true']) {
      const nb = structuredClone(won);
      nb.outcome.reward = nonBool;
      assert.throws(() => validateBattle(nb), /Corrupt settlement/, `validateBattle must reject non-boolean reward=${JSON.stringify(nonBool)}`);
    }
    const settledBad = structuredClone(won);
    settledBad.pendingSettlement = false;
    settledBad.outcome.reward = true;
    assert.throws(() => validateBattle(settledBad), /Corrupt settlement/);
    const wrongPractice = structuredClone(won);
    wrongPractice.outcome.practice = 'campaign';
    assert.throws(() => validateBattle(wrongPractice), /Corrupt settlement/);
  }

  // Real createChallengeBattle played out cleanly
  const chWon = playOut(createChallengeBattle(4242, 'reward-check'));
  assert.equal(chWon.status, 'RESOLVED');
  assert.equal(chWon.outcome.winner, 'p');
  assert.equal(chWon.outcome.practice, 'challenge');
  assert.equal(chWon.outcome.reward, false);
  assert.equal(validateBattle(chWon), true);
});
