import test from 'node:test';
import assert from 'node:assert/strict';
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import data from '../src/data/reference-data.json' with { type: 'json' };
import adventureWorlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import { command, newCampaign, validate } from '../src/core/campaign.js';
import { createEncounterBattle } from '../src/core/battle.js';
import { createDefense } from '../src/core/defense.js';
import { AGE_MILESTONES } from '../src/core/rules.js';
import { adventureGeometryForWorld, adventureMap, routeTo } from '../src/core/navigation.js';
import { checksum, decode, encode, load, SAVE_KEY } from '../src/core/save.js';

class MemoryStorage {
  #store = new Map();
  getItem(k) { return this.#store.has(k) ? this.#store.get(k) : null; }
  setItem(k, v) { this.#store.set(k, String(v)); }
  removeItem(k) { this.#store.delete(k); }
}

const wrapRaw = state => {
  const payload = JSON.stringify(state);
  return JSON.stringify({ schema: 1, payload, checksum: checksum(payload) });
};

function makePendingEncounterState(seed = 20261214) {
  let state = newCampaign(contract, data, 1000, seed, 'grasslands');
  state = command(state, { id: 'enter-adv', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);
  const world = adventureWorlds.find(w => w.id === 'grasslands');
  const geo = adventureGeometryForWorld(contract.geometry.adventure, world, seed);
  const map = adventureMap(geo);
  const guardCell = geo.anchors['guard-cache'].map(Math.floor);
  const route = routeTo(map, [state.adventure.x, state.adventure.y], guardCell);
  state = command(state, { id: 'move-guard', type: 'MOVE', payload: { path: route.cells } }, 1000, data);
  assert.ok(state.adventure?.pendingEncounter, 'pendingEncounter created on guard move');
  return state;
}

export function buildMigrationFixtures20261214() {
  // a) Fresh Stone Mage & Knight campaigns
  const freshKnight = newCampaign(contract, data, 1000, 14001, 'grasslands');
  const freshMage = command(
    newCampaign(contract, data, 1000, 14002, 'grasslands'),
    { id: 'set-mage', type: 'SET_CLASS', payload: { class: 'mage' } },
    1000,
    data
  );

  // b) Active Encounter battle (7x10 & 18x12) and Pending Skirmish battle
  //    (including legacy stack placement in [0,6,3,4] with tactics: 0)
  // F04/R03 update: BEGIN_ENCOUNTER and START_SIEGE now enter PENDING/PREP; pre-repair active fixtures
  // advance through deployment/wave start or use legacy phase:'wave' so they represent pre-repair active saves.
  const encounter18x12Base = makePendingEncounterState(14003);
  let activeEncounter18x12 = command(
    encounter18x12Base,
    { id: 'begin-enc-18x12', type: 'BEGIN_ENCOUNTER', payload: {} },
    1000,
    data
  );
  activeEncounter18x12 = command(activeEncounter18x12, { id: 'auto-enc-18x12', type: 'AUTO_DEPLOY_BATTLE', payload: {} }, 1000, data);
  activeEncounter18x12 = command(activeEncounter18x12, { id: 'start-enc-18x12', type: 'START_DEPLOYED_BATTLE', payload: {} }, 1000, data);

  const activeEncounter7x10 = makePendingEncounterState(14004);
  activeEncounter7x10.battle = createEncounterBattle(activeEncounter7x10, data, { legacyArena: true });
  activeEncounter7x10.battle.id = `battle-${activeEncounter7x10.adventure.pendingEncounter.id}-r${activeEncounter7x10.revision}`;

  let pendingSkirmish = newCampaign(contract, data, 1000, 14005, 'grasslands');
  pendingSkirmish = command(pendingSkirmish, { id: 'start-skirmish', type: 'START_SKIRMISH', payload: {} }, 1000, data);
  const firstMovableId = pendingSkirmish.battle.deployment.movableIds[0];
  // Pre-repair legacy skirmish deployment allowed placing at [0, 6] inside alliedZone [0,6,3,4] with tactics: 0.
  const firstStack = pendingSkirmish.battle.stacks.find(s => s.id === firstMovableId);
  firstStack.x = 0;
  firstStack.y = 6;
  pendingSkirmish.battle.deployment.placedIds.push(firstMovableId);

  // c) Active & Resolved Defense session (legacy single armyDeployed: true, army: {...} + towers: [...])
  let activeDefense = newCampaign(contract, data, 1000, 14006, 'grasslands');
  activeDefense.defense = createDefense(activeDefense, data, { practice: 'siege', waves: 5, phase: 'wave' });
  activeDefense = command(
    activeDefense,
    { id: 'deploy-army', type: 'DEPLOY_ARMY', payload: { stackId: activeDefense.army[0].id, siteId: null } },
    1000,
    data
  );
  activeDefense = command(activeDefense, { id: 'tick-def', type: 'DEFENSE', payload: { dt: 0.5 } }, 1000, data);

  const resolvedDefense = command(
    structuredClone(activeDefense),
    { id: 'retreat-def', type: 'RETREAT_DEFENSE', payload: { confirm: true } },
    1000,
    data
  );

  // d) Legacy campaign with story.milestones = { "0": true, "1": true },
  //    story.rival = "Malakor the Flayed", hero.spells absent, campaign absent, army with ranked Veterans
  const legacyCampaign = newCampaign(contract, data, 1000, 14007, 'grasslands');
  legacyCampaign.age = 1;
  legacyCampaign.story.milestones = { '0': true, '1': true };
  legacyCampaign.story.rival = 'Malakor the Flayed';
  delete legacyCampaign.hero.spells;
  delete legacyCampaign.campaign;
  legacyCampaign.army = [
    { id: 'army-1', kind: 'role', type: 'melee', age: 1, count: 14, rank: 2, xp: 180 },
    { id: 'army-2', kind: 'role', type: 'ranged', age: 1, count: 10, rank: 3, xp: 420 },
  ];

  const encodableStates = {
    freshKnight,
    freshMage,
    activeEncounter18x12,
    activeEncounter7x10,
    activeDefense,
    resolvedDefense,
    legacyCampaign,
  };

  const encoded = {
    ...Object.fromEntries(
      Object.entries(encodableStates).map(([name, state]) => [name, encode(state, data)])
    ),
    pendingSkirmish: wrapRaw(pendingSkirmish),
  };

  const validStates = {
    ...encodableStates,
    pendingSkirmish,
  };

  // e) Corrupt / null variants (must fail validation / return 'DAMAGED' with raw bytes preserved)
  const milestonesNullState = structuredClone(freshKnight);
  milestonesNullState.story.milestones = null;

  const armyBadState = structuredClone(freshKnight);
  armyBadState.army = 'bad';

  const badChecksumEnvelope = JSON.stringify({
    schema: 1,
    payload: JSON.stringify(freshKnight),
    checksum: '00000000',
  });

  const corrupt = {
    milestonesNullRaw: wrapRaw(milestonesNullState),
    armyBadRaw: wrapRaw(armyBadState),
    badChecksumRaw: badChecksumEnvelope,
    milestonesNullState,
    armyBadState,
  };

  return { validStates, encoded, corrupt };
}

test('Task 1a: Fresh Stone Mage & Knight pre-repair fixtures encode and decode cleanly', () => {
  const { encoded } = buildMigrationFixtures20261214();

  const knight = decode(encoded.freshKnight, data);
  assert.equal(knight.age, 0);
  assert.equal(knight.hero.class, 'knight');
  assert.equal(knight.hero.mana, 10);
  assert.equal(validate(knight, data), true);

  const mage = decode(encoded.freshMage, data);
  assert.equal(mage.age, 0);
  assert.equal(mage.hero.class, 'mage');
  assert.equal(mage.hero.mana, 40);
  assert.equal(validate(mage, data), true);
});

test('Task 1b: Active Encounter (7x10 & 18x12) and Pending Skirmish ([0,6,3,4], tactics:0) fixtures encode and decode cleanly', () => {
  const { encoded } = buildMigrationFixtures20261214();

  const enc18 = decode(encoded.activeEncounter18x12, data);
  assert.equal(enc18.battle.status, 'ACTIVE');
  assert.equal(enc18.battle.arena.cols, 18);
  assert.equal(enc18.battle.arena.rows, 12);
  assert.equal(validate(enc18, data), true);

  const enc7 = decode(encoded.activeEncounter7x10, data);
  assert.equal(enc7.battle.status, 'ACTIVE');
  assert.equal(enc7.battle.arena, undefined);
  assert.equal(validate(enc7, data), true);

  const rawSkirmishPayload = JSON.parse(JSON.parse(encoded.pendingSkirmish).payload);
  const rawPlaced = rawSkirmishPayload.battle.stacks.find(s => s.id === rawSkirmishPayload.battle.deployment.placedIds[0]);
  assert.deepEqual([rawPlaced.x, rawPlaced.y], [0, 6]);

  const skirmish = decode(encoded.pendingSkirmish, data);
  assert.equal(skirmish.battle.status, 'PENDING');
  assert.equal(skirmish.hero.skills.tactics, 0);
  assert.equal(skirmish.battle.deployment.placedIds.length, 1);
  const placed = skirmish.battle.stacks.find(s => s.id === skirmish.battle.deployment.placedIds[0]);
  assert.ok(placed.x >= 0 && placed.x < 3 && placed.y >= 6 && placed.y < 10);
  assert.equal(validate(skirmish, data), true);
  assert.ok(encode(skirmish, data));
});

test('Task 1c: Active & Resolved Defense fixtures (single armyDeployed + towers) encode and decode cleanly', () => {
  const { encoded } = buildMigrationFixtures20261214();

  const active = decode(encoded.activeDefense, data);
  assert.equal(active.defense.status, 'ACTIVE');
  assert.equal(active.defense.armyDeployed, true);
  assert.ok(active.defense.army && typeof active.defense.army.stackId === 'string');
  assert.ok(Array.isArray(active.defense.towers) && active.defense.towers.length >= 2);
  assert.equal(validate(active, data), true);

  const resolved = decode(encoded.resolvedDefense, data);
  assert.equal(resolved.defense.status, 'RESOLVED');
  assert.equal(resolved.defense.pendingSettlement, true);
  assert.equal(resolved.defense.armyDeployed, true);
  assert.ok(resolved.defense.army && typeof resolved.defense.army.stackId === 'string');
  assert.ok(Array.isArray(resolved.defense.towers) && resolved.defense.towers.length >= 2);
  assert.equal(validate(resolved, data), true);
});

// R04/R05 update: adoptProgress backfills absent campaign:{cleared:0} and milestonePaid:{} without auto-paying legacy milestones.
test('Task 1d: Legacy campaign fixture (milestones, Malakor the Flayed, absent spells/campaign, ranked Veterans) encodes and decodes cleanly', () => {
  const { encoded } = buildMigrationFixtures20261214();

  const legacy = decode(encoded.legacyCampaign, data);
  assert.deepEqual(legacy.story.milestones, { '0': true, '1': true });
  assert.deepEqual(legacy.story.milestonePaid, {});
  assert.equal(legacy.story.rival, 'Malakor the Flayed');
  assert.equal(Object.hasOwn(legacy.hero, 'spells'), false);
  assert.deepEqual(legacy.campaign, { cleared: 0 });
  assert.equal(legacy.hero.name, 'Commander');
  assert.equal(legacy.hero.banner, 'crest-sun');
  assert.deepEqual(legacy.army.map(s => [s.rank, s.xp]), [[2, 180], [3, 420]]);
  assert.equal(validate(legacy, data), true);

  // Unpaid legacy milestone 0 can be claimed once without auto-paying on load, and cannot double-claim.
  const goldBefore = legacy.resources.gold;
  const paid0 = command(legacy, { id: 'legacy-m0', type: 'CLAIM_MILESTONE', payload: { age: 0 } }, legacy.clock, data);
  assert.equal(paid0.resources.gold, goldBefore + AGE_MILESTONES[0].gold);
  assert.equal(paid0.story.milestonePaid[0], true);
  assert.throws(() => command(paid0, { id: 'legacy-m0-dup', type: 'CLAIM_MILESTONE', payload: { age: 0 } }, paid0.clock, data), /already claimed/);
});

test('Task 1e: Corrupt/null variants (milestones: null, army: "bad", invalid checksum) fail validation and return DAMAGED with raw bytes preserved', () => {
  const { corrupt } = buildMigrationFixtures20261214();

  assert.throws(() => encode(corrupt.milestonesNullState, data));
  assert.throws(() => encode(corrupt.armyBadState, data));
  assert.throws(() => validate(corrupt.milestonesNullState, data));
  assert.throws(() => validate(corrupt.armyBadState, data));

  for (const [label, raw] of [
    ['milestones-null', corrupt.milestonesNullRaw],
    ['army-bad', corrupt.armyBadRaw],
    ['invalid-checksum', corrupt.badChecksumRaw],
  ]) {
    assert.throws(() => decode(raw, data), label);
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, raw);
    const loaded = load(storage, data);
    assert.equal(loaded.status, 'DAMAGED', `${label} returns DAMAGED`);
    assert.equal(loaded.state, null, `${label} returns null state`);
    assert.equal(storage.getItem(SAVE_KEY), raw, `${label} preserves exact raw bytes`);
  }
});
