import test from 'node:test';
import assert from 'node:assert/strict';
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import data from '../src/data/reference-data.json' with { type: 'json' };
import worlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import { newCampaign, command, validate, regionExitUnlocked, adventureJourneyComplete } from '../src/core/campaign.js';
import { checksum, decode, encode } from '../src/core/save.js';
import { adventureGeometryForWorld, adventureMap, isOpen, stepCost } from '../src/core/navigation.js';

// Deliberately isolated fixtures: these prove command invariants, not earned play.
let sequence = 0;
const act = (state, type, payload = {}) => command(state, { id: `boundary-${++sequence}`, type, payload }, state.clock, data);
const fresh = (world = 'grasslands') => act(newCampaign(contract, data, 1000, 4202, world), 'ENTER_ADVENTURE');
const geometry = state => adventureGeometryForWorld(contract.geometry.adventure, worlds.find(w => w.id === state.adventureWorldId), state.seed);
function atSite(state, id) {
  [state.adventure.x, state.adventure.y] = geometry(state).sites.find(site => site.id === id).approach;
  return state;
}
function rejectsUnchanged(state, type, payload, pattern) {
  const before = structuredClone(state);
  assert.throws(() => act(state, type, payload), pattern);
  assert.deepEqual(state, before, 'rejection cannot spend resources, mutate offers, or advance RNG');
}
function resolvedDefenseFixture(state) {
  for (const enemy of state.defense.queue) Object.assign(enemy, { spawned: true, hp: 0, progress: 10, leaked: false });
  Object.assign(state.defense, {
    enemies: [...state.defense.queue], clearedWaves: state.defense.waves,
    status: 'RESOLVED', pendingSettlement: true, winner: 'p',
  });
  return state;
}

test('Adventure Defense rejects unknown, friendly, remote and guard-blocked sites atomically', () => {
  rejectsUnchanged(fresh(), 'START_ADVENTURE_DEFENSE', { siteId: 'does-not-exist' }, /Unknown hostile/);
  rejectsUnchanged(atSite(fresh(), 'town'), 'START_ADVENTURE_DEFENSE', { siteId: 'town' }, /Unknown hostile/);
  rejectsUnchanged(fresh('underworld'), 'START_ADVENTURE_DEFENSE', { siteId: 'town' }, /approach/);
  let state = atSite(fresh('underworld'), 'town');
  state = act(state, 'START_ADVENTURE_DEFENSE', { siteId: 'town' });
  assert.equal(state.defense.adventureOrigin.worldId, 'underworld');
});

test('captured strongholds cannot pay again under a fresh transaction or forged second result', () => {
  let state = atSite(fresh('underworld'), 'town');
  state = act(state, 'START_ADVENTURE_DEFENSE', { siteId: 'town' });
  const resolved = structuredClone(resolvedDefenseFixture(state));
  state = act(state, 'SETTLE_DEFENSE');
  const saved = decode(encode(state, data), data);
  rejectsUnchanged(saved, 'START_ADVENTURE_DEFENSE', { siteId: 'town' }, /already captured/);
  saved.defense = resolved.defense;
  rejectsUnchanged(saved, 'SETTLE_DEFENSE', {}, /already captured/);
});

test('every specialized shrine command checks its region-defined type', () => {
  const commands = { skill: 'OFFER_ADVENTURE_SHRINE_SKILL', spell: 'CLAIM_ADVENTURE_SHRINE_WISDOM', kno: 'CLAIM_ADVENTURE_SHRINE_KNO', xp: 'CLAIM_ADVENTURE_SHRINE_XP' };
  for (const [type, world] of Object.entries({ skill: 'grasslands', spell: 'tundra', kno: 'haunted-marsh', xp: 'desert-volcano' })) {
    const state = atSite(fresh(world), 'shrine');
    for (const [other, cmd] of Object.entries(commands)) {
      if (other !== type) rejectsUnchanged(state, cmd, {}, /Wrong shrine type/);
    }
    const accepted = act(state, commands[type]);
    assert.equal(validate(accepted, data), true);
  }
});

test('Wisdom generic visit offers study, preserves the offer on reload and grants only once', () => {
  let state = atSite(fresh('tundra'), 'shrine');
  state = act(state, 'VISIT_ADVENTURE_SHRINE');
  assert.equal(state.hero.skills.wisdom, 0);
  assert.deepEqual(state.hero.offers.at(-1).choices, ['wisdom']);
  state = decode(encode(state, data), data);
  state = act(state, 'CHOOSE_SKILL', { skill: 'wisdom' });
  assert.equal(state.hero.skills.wisdom, 1);
  rejectsUnchanged(state, 'CLAIM_ADVENTURE_SHRINE_WISDOM', {}, /already visited/);
});

test('invalid and unsupported exit requirements stay locked', () => {
  const state = fresh();
  for (const definition of [null, {}, { requiredObjectives: [{ type: 'guard', targetId: 'missing' }] }, { requiredObjectives: [{ type: 'mystery', targetId: 'town' }] }]) {
    assert.equal(regionExitUnlocked(state, definition), false);
  }
  assert.equal(regionExitUnlocked(state, { requiredObjectives: [{ type: 'capture', targetId: 'town' }] }), false);
  state.adventure.capturedSettlements.push('town');
  assert.equal(regionExitUnlocked(state, { requiredObjectives: [{ type: 'capture', targetId: 'town' }] }), true);
});

test('archived regions receive full validation before encode or import promotion', () => {
  const base = fresh();
  const archive = fresh('tundra').adventure;
  for (const mutate of [
    a => { a.x = -999; }, a => { a.y = 'invalid'; }, a => { a.moves = -1; }, a => { a.moves = 99999; },
    a => { a.visited.push('bad-cell'); }, a => { a.resolvedGuards.push('15,99'); },
    a => { a.collectedCaches.push('fake'); }, a => { a.capturedSettlements.push('fake'); },
    a => { a.claimedSites.push('fake'); }, a => { a.cacheOffers.gold = Infinity; },
  ]) {
    const state = structuredClone(base);
    state.adventureRegions.tundra = structuredClone(archive);
    mutate(state.adventureRegions.tundra);
    assert.throws(() => validate(state, data));
    assert.throws(() => encode(state, data));
    const payload = JSON.stringify(state);
    assert.throws(() => decode(JSON.stringify({ schema: 1, payload, checksum: checksum(payload) }), data));
  }
});

test('Knowledge bonus must match distinct completed Knowledge-shrine sources', () => {
  const state = fresh();
  state.hero.shrineBonus.kno = 999;
  assert.throws(() => validate(state, data), /shrine bonus sources/);
  let earned = atSite(fresh('haunted-marsh'), 'shrine');
  earned = act(earned, 'CLAIM_ADVENTURE_SHRINE_KNO');
  const saved = decode(encode(earned, data), data);
  assert.equal(saved.hero.shrineBonus.kno, 1);
  assert.equal(saved.hero.points, 0, 'no invented primary point');
  saved.adventure.claimedSites = [];
  assert.throws(() => validate(saved, data), /shrine bonus sources/);
});

test('retreat can recover along legal terrain without clearing or rerolling the guard', () => {
  let state = fresh();
  const geo = geometry(state);
  const guard = geo.anchors['guard-ruin'].map(Math.floor);
  const map = adventureMap(geo);
  const openStep = cell => isOpen(map, ...cell) && !map.guards.has(cell.join(','));
  const origin = [[0, 1], [1, 0], [-1, 0], [0, -1]]
    .map(([dx, dy]) => [guard[0] + dx, guard[1] + dy])
    .find(cell => openStep(cell) && [[0, 1], [1, 0], [-1, 0], [0, -1]].some(([dx, dy]) => {
      const away = [cell[0] + dx, cell[1] + dy];
      return !(away[0] === guard[0] && away[1] === guard[1]) && openStep(away);
    }));
  assert.ok(origin, 'legal recovery origin exists');
  [state.adventure.x, state.adventure.y] = origin;
  state = act(state, 'MOVE', { path: [guard] });
  const pack = structuredClone(state.adventure.pendingEncounter.pack);
  state = act(state, 'BEGIN_ENCOUNTER');
  // F04 restoration: BEGIN_ENCOUNTER starts in PENDING deployment; deploy and start battle before tactical retreat.
  state = act(state, 'AUTO_DEPLOY_BATTLE');
  state = act(state, 'START_DEPLOYED_BATTLE');
  state = act(state, 'BATTLE', { action: 'retreat', confirm: true });
  state = act(state, 'SETTLE_BATTLE');
  assert.equal(state.adventure.pendingEncounter.retreated, true);
  rejectsUnchanged(state, 'MOVE', { path: [guard] }, /re-engage/);
  const away = [[0,1],[-1,0],[1,0],[0,-1]].map(([dx,dy]) => [origin[0]+dx,origin[1]+dy]).find(cell => {
    if (!isOpen(map,...cell) || map.guards.has(cell.join(','))) return false;
    try { return stepCost(map,origin,cell) <= state.adventure.moves; } catch { return false; }
  });
  assert.ok(away, 'legal recovery step exists in fixture');
  state = act(state, 'MOVE', { path: [away] });
  assert.equal(state.adventure.pendingEncounter, null);
  assert.ok(!state.adventure.resolvedGuards.includes(guard.join(',')));
  state = decode(encode(state, data), data);
  state = act(state, 'END_DAY');
  [state.adventure.x,state.adventure.y] = origin;
  state = act(state, 'MOVE', { path: [guard] });
  assert.deepEqual(state.adventure.pendingEncounter.pack, pack, 'original pack survives recovery and reload');
});

test('a bounded travel receipt survives reload without replaying or double charging movement', () => {
  let state = fresh();
  const map = adventureMap(geometry(state));
  const from = [state.adventure.x,state.adventure.y];
  const next = [[0,-1],[1,0],[0,1],[-1,0]].map(([dx,dy]) => [from[0]+dx,from[1]+dy]).find(cell => isOpen(map,...cell) && !map.guards.has(cell.join(',')));
  const input = { id: 'travel-receipt-once', type: 'MOVE', payload: { path: [next] } };
  const moves = state.adventure.moves;
  state = command(state,input,1000,data);
  const saved = decode(encode(state,data),data);
  assert.deepEqual(saved.adventure.lastTravel.from,from);
  assert.deepEqual(saved.adventure.lastTravel.path,[next]);
  assert.equal(saved.adventure.moves,moves-saved.adventure.lastTravel.cost);
  assert.deepEqual(command(saved,input,1000,data),saved);
});

test('legacy generic shrine claims do not gain or lose Knowledge during migration', () => {
  const legacySkill = atSite(fresh('haunted-marsh'), 'shrine');
  delete legacySkill.hero.shrineBonus;
  delete legacySkill.hero.shrineGrantSources;
  legacySkill.adventure.claimedSites.push('shrine');
  let payload = JSON.stringify(legacySkill);
  let loaded = decode(JSON.stringify({ schema: 1, payload, checksum: checksum(payload) }),data);
  assert.equal(loaded.hero.shrineBonus.kno,0);
  assert.deepEqual(loaded.hero.shrineGrantSources,[]);

  let earned = atSite(fresh('haunted-marsh'),'shrine');
  earned = act(earned,'CLAIM_ADVENTURE_SHRINE_KNO');
  delete earned.hero.shrineGrantSources;
  payload = JSON.stringify(earned);
  loaded = decode(JSON.stringify({ schema: 1, payload, checksum: checksum(payload) }),data);
  assert.equal(loaded.hero.shrineBonus.kno,1);
  assert.deepEqual(loaded.hero.shrineGrantSources,['haunted-marsh']);
});

test('a final-region scenario cannot claim completion of all twelve realms', () => {
  const state = fresh('sunken-jungle');
  state.adventure.resolvedGuards.push(geometry(state).anchors['guard-ruin'].map(Math.floor).join(','));
  assert.equal(adventureJourneyComplete(state),false);
  for (const world of worlds) {
    const entered = fresh(world.id);
    entered.adventure.resolvedGuards = Object.entries(geometry(entered).anchors).filter(([id]) => id.startsWith('guard-')).map(([,point]) => point.map(Math.floor).join(','));
    if (world.id === state.adventureWorldId) state.adventure = entered.adventure;
    else state.adventureRegions[world.id] = entered.adventure;
  }
  assert.equal(adventureJourneyComplete(state),true);
  state.adventureRegions.grasslands.resolvedGuards = [];
  assert.equal(adventureJourneyComplete(state),false);
});
