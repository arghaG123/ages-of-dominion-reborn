import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  CODE_MAX,
  RULES_REVISION,
  challengeDescriptor,
  challengeResult,
  decodeChallengeCode,
  encodeChallengeCode,
  reproduceChallenge,
  validateDescriptor,
} from '../src/core/challenge.js';
import {
  createChallengeBattle,
  createSkirmishBattle,
  playOut,
  startBattle,
  strike,
  validateBattle,
} from '../src/core/battle.js';
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import { command, newCampaign } from '../src/core/campaign.js';
import { checksum, decode, encode, load, save } from '../src/core/save.js';

const data = JSON.parse(fs.readFileSync('src/data/reference-data.json', 'utf8'));
let seq = 0;
function act(state, type, payload = {}, now = state.clock) {
  seq += 1;
  return command(state, { id: `r8-${seq}`, type, payload }, now, data);
}

function encodeRawB64Url(str) {
  return Buffer.from(str, 'utf8')
    .toString('base64')
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

function memStorage() {
  const map = new Map();
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
    _dump: () => Object.fromEntries(map),
  };
}

test('Round 8: decodeChallengeCode handles null, primitives, arrays, missing integrity, truncation, oversize, and invalid fields without throwing', () => {
  const validDesc = challengeDescriptor(4242, 'alpha-run');
  const validCode = encodeChallengeCode(validDesc);
  assert.deepEqual(decodeChallengeCode(validCode).descriptor, validDesc);

  // Non-object JSON payloads must never throw
  assert.equal(encodeRawB64Url('null'), 'bnVsbA');
  for (const payload of ['null', '123', '"hello"', 'true', 'false', '[]', '[1,2]']) {
    const out = decodeChallengeCode(encodeRawB64Url(payload));
    assert.ok(out && typeof out.error === 'string' && out.error.length > 0, `expected error for payload ${payload}`);
  }

  // Missing or non-string integrity
  for (const badObj of [
    validDesc,
    { ...validDesc, integrity: null },
    { ...validDesc, integrity: 12345 },
    { ...validDesc, integrity: '' },
    { ...validDesc, integrity: 'deadbeef' },
    { ...validDesc, schema: 2, integrity: checksum(JSON.stringify({ ...validDesc, schema: 2 })) },
    { ...validDesc, scenarioId: 'other', integrity: checksum(JSON.stringify({ ...validDesc, scenarioId: 'other' })) },
    { ...validDesc, seed: -1, integrity: checksum(JSON.stringify({ ...validDesc, seed: -1 })) },
    { ...validDesc, seed: 4294967296, integrity: checksum(JSON.stringify({ ...validDesc, seed: 4294967296 })) },
    { ...validDesc, seed: 1.5, integrity: checksum(JSON.stringify({ ...validDesc, seed: 1.5 })) },
    { ...validDesc, seed: '4242', integrity: checksum(JSON.stringify({ ...validDesc, seed: '4242' })) },
    { ...validDesc, label: '', integrity: checksum(JSON.stringify({ ...validDesc, label: '' })) },
    { ...validDesc, label: ' leading', integrity: checksum(JSON.stringify({ ...validDesc, label: ' leading' })) },
    { ...validDesc, label: 'trailing ', integrity: checksum(JSON.stringify({ ...validDesc, label: 'trailing ' })) },
    { ...validDesc, label: 'bad$label!', integrity: checksum(JSON.stringify({ ...validDesc, label: 'bad$label!' })) },
    { ...validDesc, label: 'a'.repeat(65), integrity: checksum(JSON.stringify({ ...validDesc, label: 'a'.repeat(65) })) },
    { ...validDesc, extra: 1, integrity: checksum(JSON.stringify({ ...validDesc, extra: 1 })) },
  ]) {
    const encoded = encodeRawB64Url(JSON.stringify(badObj));
    if (encoded.length <= CODE_MAX) {
      const out = decodeChallengeCode(encoded);
      assert.ok(out.error, `expected error for ${JSON.stringify(badObj)}`);
    }
  }

  // Empty, whitespace, malformed, truncated, oversize
  for (const raw of ['', '   ', 'bad!!', validCode.slice(0, 20), validCode.slice(0, -1), 'A'.repeat(CODE_MAX + 1)]) {
    const out = decodeChallengeCode(raw);
    assert.ok(out.error, `expected error for raw=${raw.slice(0, 24)}`);
  }

  // Legacy validateDescriptor still rejects invalid shapes cleanly
  assert.ok(validateDescriptor(null).error);
  assert.ok(validateDescriptor([]).error);
});

test('Round 8: reproduceChallenge is deterministic and label does not alter gameplay', () => {
  const a1 = reproduceChallenge(4242, 'alpha-run');
  const a2 = reproduceChallenge(4242, 'alpha-run');
  const b = reproduceChallenge(4242, 'beta-run');

  assert.equal(a1.rulesRevision, RULES_REVISION);
  assert.deepEqual(a1, a2);
  assert.equal(a1.digest, 'ff07d12c');
  assert.equal(a1.outcome.reward, false);
  assert.equal(a1.outcome.practice, 'challenge');

  // Varying only label keeps identical gameplay while descriptor digest differs
  assert.deepEqual(b.outcome, a1.outcome);
  assert.equal(b.rounds, a1.rounds);
  assert.deepEqual(b.survivors, a1.survivors);
  assert.deepEqual(b.actions, a1.actions);
  assert.notEqual(b.digest, a1.digest);
});

test('Round 8: narrow legacy pre-v2 practice victory adoption keeps v2 and validateBattle strict and grants zero reward', () => {
  const makeResolvedChallengeState = () => {
    let s = newCampaign(contract, data, 1_700_000_000_000, 77);
    s = act(s, 'SET_CLASS', { class: 'healer' });
    s.battle = playOut(createChallengeBattle(4242, 'legacy-check'));
    assert.equal(s.battle.settlementVersion, 2);
    assert.equal(s.battle.outcome.reward, false);
    return s;
  };

  // 1) Tampered NEW (settlementVersion: 2) challenge victory with reward=true MUST fail decode()
  {
    const s = makeResolvedChallengeState();
    const tampered = structuredClone(s);
    tampered.battle.outcome.reward = true;
    const payload = JSON.stringify(tampered);
    const envelope = JSON.stringify({ schema: 1, payload, checksum: checksum(payload) });
    assert.throws(() => decode(envelope, data), /Corrupt settlement/);
    assert.throws(() => validateBattle(tampered.battle), /Corrupt settlement/);
  }

  // 2) Simulated pre-v2 (Round 7b format, no settlementVersion) challenge & skirmish victories adopt with reward=false
  for (const practice of ['challenge', 'skirmish']) {
    let s = newCampaign(contract, data, 1_700_000_000_000, 88);
    s = act(s, 'SET_CLASS', { class: 'healer' });
    const beforeGold = s.resources.gold;
    const beforeXp = s.hero.xp;
    const beforeItems = s.inventory.length;
    s.battle = practice === 'challenge'
      ? playOut(createChallengeBattle(4242, 'legacy-r7b'))
      : strike(startBattle({
          id: 'skirmish-legacy-r7b',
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

    // Simulate pre-v2 save bytes (no settlementVersion, reward=true)
    const legacy = structuredClone(s);
    delete legacy.battle.settlementVersion;
    legacy.battle.outcome.reward = true;
    const payload = JSON.stringify(legacy);
    const envelope = JSON.stringify({ schema: 1, payload, checksum: checksum(payload) });

    // Direct validateBattle remains strict!
    assert.throws(() => validateBattle(legacy.battle), /Corrupt settlement/);

    // decode() narrowly adopts pre-v2 legitimate practice victory
    const adopted = decode(envelope, data);
    assert.equal(adopted.battle.outcome.reward, false);
    assert.equal(adopted.battle.outcome.practice, practice);
    assert.equal(adopted.battle.settlementVersion, 2);
    assert.equal(adopted.battle.pendingSettlement, true);

    // Settling grants zero campaign reward
    const settled = act(adopted, 'SETTLE_BATTLE', {});
    assert.equal(settled.battle, null);
    assert.equal(settled.resources.gold, beforeGold);
    assert.equal(settled.hero.xp, beforeXp);
    assert.equal(settled.inventory.length, beforeItems);

    // Re-encode and reload succeeds cleanly
    const reencoded = encode(settled, data);
    const reloaded = decode(reencoded, data);
    assert.equal(reloaded.battle, null);
    assert.equal(reloaded.resources.gold, beforeGold);
  }

  // 3) Negative cases that MUST NOT be adopted (even without settlementVersion)
  const makeLegacyEnvelope = mutator => {
    const s = makeResolvedChallengeState();
    delete s.battle.settlementVersion;
    mutator(s.battle);
    const payload = JSON.stringify(s);
    return JSON.stringify({ schema: 1, payload, checksum: checksum(payload) });
  };
  const mustFail = [
    ['campaign victory reward=false', b => { b.practice = 'campaign'; b.outcome = { winner: 'p', practice: 'campaign', reward: false }; }],
    ['challenge defeat reward=true', b => { b.outcome = { winner: 'e', practice: 'challenge', reward: true }; b.stacks[0].count = 0; b.stacks[0].dead = true; b.stacks[0].top = 0; b.stacks[1].count = 4; b.stacks[1].dead = false; b.stacks[1].top = 10; }],
    ['challenge retreat reward=true', b => { b.outcome = { winner: 'retreat', practice: 'challenge', reward: true }; }],
    ['challenge false victory living enemy', b => { b.outcome = { winner: 'p', practice: 'challenge', reward: true }; b.stacks[1].count = 1; b.stacks[1].dead = false; b.stacks[1].top = 10; }],
    ['challenge non-bool reward string', b => { b.outcome = { winner: 'p', practice: 'challenge', reward: 'true' }; }],
    ['challenge mismatched outcome.practice', b => { b.outcome = { winner: 'p', practice: 'campaign', reward: true }; }],
  ];
  for (const [label, mutator] of mustFail) {
    assert.throws(() => decode(makeLegacyEnvelope(mutator), data), /Corrupt settlement|False resolved victory/, `must reject: ${label}`);
  }

  // 4) Failed decode does not overwrite live or backup storage bytes
  const store = memStorage();
  let base = newCampaign(contract, data, 1_700_000_000_000, 55);
  base = act(base, 'SET_CLASS', { class: 'mage' });
  save(store, base, data);
  base.revision += 1;
  base.resources.gold += 10;
  save(store, base, data);
  const beforeDump = store._dump();
  const badNew = makeResolvedChallengeState();
  badNew.battle.outcome.reward = true;
  const badPayload = JSON.stringify(badNew);
  const badEnv = JSON.stringify({ schema: 1, payload: badPayload, checksum: checksum(badPayload) });
  assert.throws(() => decode(badEnv, data), /Corrupt settlement/);
  assert.deepEqual(store._dump(), beforeDump);
  assert.equal(load(store, data).status, 'VALID');
});
