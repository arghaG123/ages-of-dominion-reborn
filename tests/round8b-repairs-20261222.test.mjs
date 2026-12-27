import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  RULES_REVISION,
  challengeDescriptor,
  decodeChallengeCode,
  encodeChallengeCode,
  reproduceChallenge,
} from '../src/core/challenge.js';
import {
  createChallengeBattle,
  playOut,
  retreat,
  startBattle,
  strike,
  validateBattle,
} from '../src/core/battle.js';
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import { command, newCampaign } from '../src/core/campaign.js';
import { checksum, decode } from '../src/core/save.js';

const data = JSON.parse(fs.readFileSync('src/data/reference-data.json', 'utf8'));
const b64url = str => Buffer.from(str, 'utf8').toString('base64').replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');

let seq = 0;
function act(state, type, payload = {}, now = state.clock) {
  seq += 1;
  return command(state, { id: `r8b-${seq}`, type, payload }, now, data);
}

test('Round 8b: challengeResult exports survivorStacks with count and top HP while preserving exact digest', () => {
  const a1 = reproduceChallenge(4242, 'alpha-run');
  const a2 = reproduceChallenge(4242, 'alpha-run');
  const b = reproduceChallenge(4242, 'beta-run');

  assert.equal(a1.rulesRevision, RULES_REVISION);
  assert.equal(a1.digest, 'ff07d12c');
  assert.equal(b.digest, '4353919a');
  assert.deepEqual(a1, a2);
  assert.ok(Array.isArray(a1.survivorStacks) && a1.survivorStacks.length > 0);
  for (const st of a1.survivorStacks) {
    assert.ok(typeof st.id === 'string' && st.id.length > 0);
    assert.ok(st.side === 'p' || st.side === 'e');
    assert.ok(Number.isInteger(st.count) && st.count > 0);
    assert.ok(Number.isFinite(st.top) && st.top > 0);
    assert.ok(Number.isFinite(st.uhp) && st.uhp > 0 && st.top <= st.uhp);
  }
  const pSum = a1.survivorStacks.filter(x => x.side === 'p').reduce((s, x) => s + x.count, 0);
  const eSum = a1.survivorStacks.filter(x => x.side === 'e').reduce((s, x) => s + x.count, 0);
  assert.equal(pSum, a1.survivors.p);
  assert.equal(eSum, a1.survivors.e);
  assert.deepEqual(b.survivorStacks, a1.survivorStacks);
  assert.deepEqual(b.actions, a1.actions);
  assert.deepEqual(b.outcome, a1.outcome);
  assert.equal(b.rounds, a1.rounds);
});

test('Round 8b: adoptBattle refuses already-settled or non-pending pre-v2 practice victories with reward=true', () => {
  const makeBase = (practice = 'challenge') => {
    let s = newCampaign(contract, data, 1_700_000_000_000, 123);
    s = act(s, 'SET_CLASS', { class: 'healer' });
    s.battle = practice === 'challenge'
      ? playOut(createChallengeBattle(4242, 'r8b-compat'))
      : strike(startBattle({
          id: 'skirmish-r8b-compat',
          practice: 'skirmish',
          positioned: true,
          rngState: 99,
          mana: 0,
          wisdom: 0,
          stacks: [
            { id: 'p', side: 'p', x: 1, y: 3, count: 10, maxCount: 10, atk: 10, def: 5, dmin: 10, dmax: 10, uhp: 10, top: 10, spd: 8, rng: 0, shots: 0, fly: 0, kind: 'role', type: 'melee', age: 0 },
            { id: 'e', side: 'e', x: 2, y: 3, count: 1, maxCount: 1, atk: 1, def: 0, dmin: 1, dmax: 1, uhp: 1, top: 1, spd: 1, rng: 0, shots: 0, fly: 0, kind: 'creature', type: 'wolf', age: 0 },
          ],
        }), 'p', 'e', { forceMelee: true });
    return s;
  };

  const toEnv = state => {
    const payload = JSON.stringify(state);
    return JSON.stringify({ schema: 1, payload, checksum: checksum(payload) });
  };

  // Already-settled pre-v2 battle MUST NOT be adopted
  for (const practice of ['challenge', 'skirmish']) {
    const settled = makeBase(practice);
    delete settled.battle.settlementVersion;
    settled.battle.outcome.reward = true;
    settled.battle.settled = true;
    settled.battle.pendingSettlement = false;
    assert.throws(() => decode(toEnv(settled), data), /Corrupt settlement/);

    const nonPending = makeBase(practice);
    delete nonPending.battle.settlementVersion;
    nonPending.battle.outcome.reward = true;
    nonPending.battle.settled = false;
    nonPending.battle.pendingSettlement = false;
    assert.throws(() => decode(toEnv(nonPending), data), /Corrupt settlement/);

    // Legitimate pending pre-v2 practice win STILL adopts cleanly with reward=false
    const pending = makeBase(practice);
    delete pending.battle.settlementVersion;
    pending.battle.outcome.reward = true;
    assert.equal(pending.battle.pendingSettlement, true);
    assert.equal(pending.battle.settled, false);
    const adopted = decode(toEnv(pending), data);
    assert.equal(adopted.battle.outcome.reward, false);
    assert.equal(adopted.battle.settlementVersion, 2);
  }
});

test('Round 8b: retreat stamps settlementVersion 2 and decodeChallengeCode rejects proto/bad UTF-8', () => {
  const b = startBattle({
    id: 'retreat-v2',
    practice: 'skirmish',
    positioned: true,
    rngState: 7,
    mana: 0,
    wisdom: 0,
    stacks: [
      { id: 'p', side: 'p', x: 1, y: 3, count: 5, maxCount: 5, atk: 5, def: 2, dmin: 2, dmax: 4, uhp: 10, top: 10, spd: 8, rng: 0, shots: 0, fly: 0, kind: 'role', type: 'melee', age: 0 },
      { id: 'e', side: 'e', x: 5, y: 3, count: 5, maxCount: 5, atk: 5, def: 2, dmin: 2, dmax: 4, uhp: 10, top: 10, spd: 4, rng: 0, shots: 0, fly: 0, kind: 'creature', type: 'wolf', age: 0 },
    ],
  });
  const r = retreat(b);
  assert.equal(r.settlementVersion, 2);
  assert.equal(validateBattle(r), true);

  const valid = challengeDescriptor(4242, 'proto-test');
  const withProto = `{"__proto__":{"polluted":true},"schema":1,"scenarioId":"duel-v1","seed":4242,"label":"proto-test","integrity":"${checksum(JSON.stringify(valid))}"}`;
  assert.ok(decodeChallengeCode(b64url(withProto)).error);
  const withCtor = JSON.stringify({ ...valid, constructor: 'x', integrity: checksum(JSON.stringify(valid)) });
  assert.ok(decodeChallengeCode(b64url(withCtor)).error);
  assert.ok(decodeChallengeCode(encodeChallengeCode(valid) + '=').error);
  assert.ok(decodeChallengeCode('////').error);
});
