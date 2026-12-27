import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import data from '../src/data/reference-data.json' with { type: 'json' };
import adventureWorlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import { newCampaign, command, previewRegionSiteEvent, validate } from '../src/core/campaign.js';
import { adventureGeometryForWorld, adventureMap, routeTo } from '../src/core/navigation.js';
import { encode, decode, checksum, save, load, SAVE_KEY } from '../src/core/save.js';

let seq = 0;
function act(s, type, payload = {}, now = s.clock) {
  seq += 1;
  return command(s, { id: `r6-${seq}`, type, payload }, now, data);
}

function worldGeo(worldId, seed) {
  return adventureGeometryForWorld(
    contract.geometry.adventure,
    adventureWorlds.find(w => w.id === worldId),
    seed,
  );
}

function fresh(seed = 2, worldId = 'grasslands', options = {}) {
  let s = newCampaign(contract, data, 1000, seed, worldId, options);
  s = act(s, 'SET_CLASS', { class: 'mage' });
  s = act(s, 'TUTORIAL_SKIP');
  s.story.flags.enteredValley = true;
  s.resources.gold = 1200;
  return s;
}

function walkTo(s, map, goal) {
  for (let day = 0; day < 8; day++) {
    if (s.adventure.x === goal[0] && s.adventure.y === goal[1]) return s;
    if (s.adventure.pendingEncounter) return s;
    const found = routeTo(map, [s.adventure.x, s.adventure.y], goal);
    if (!found || !found.cells.length) return s;
    let chunk = [];
    let spent = 0;
    let cur = [s.adventure.x, s.adventure.y];
    for (const cell of found.cells) {
      const next = routeTo(map, cur, cell);
      if (!next || spent + next.cost > s.adventure.moves) break;
      chunk.push(cell);
      spent += next.cost;
      cur = cell;
    }
    if (!chunk.length) { s = act(s, 'END_DAY', {}); continue; }
    s = act(s, 'MOVE', { path: chunk });
  }
  return s;
}

function reachGrasslandsRuin(seed = 2, options = {}) {
  let s = act(fresh(seed, 'grasslands', options), 'ENTER_ADVENTURE');
  const geo = worldGeo('grasslands', seed);
  const map = adventureMap(geo);
  const ruin = geo.sites.find(x => x.id === 'ruin');
  const route = routeTo(map, [s.adventure.x, s.adventure.y], ruin.approach);
  if (route.cost > s.adventure.moves) s = act(s, 'END_DAY', {});
  return { state: act(s, 'MOVE', { path: route.cells }), geo, map, ruin };
}

function rawEnvelope(state) {
  const payload = JSON.stringify(state);
  return JSON.stringify({ schema: 1, payload, checksum: checksum(payload) });
}

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: k => map.has(k) ? map.get(k) : null,
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
    clear: () => map.clear(),
  };
}

function setSiteEvent(s, ev) {
  const copy = structuredClone(s);
  copy.adventure.siteEvent = structuredClone(ev);
  copy.adventureRegions[copy.adventureWorldId].siteEvent = structuredClone(ev);
  return copy;
}

test('Round 6 Treasure: bare/malformed treasure siteEvents are rejected by encode, decode, validate, and save/load', () => {
  const { state: base } = reachGrasslandsRuin(2);
  assert.equal(base.adventure.siteEvent.kind, 'treasure');
  assert.equal(base.adventure.siteEvent.treasureGold, 243);
  const validEv = base.adventure.siteEvent;

  // Bare repro from qa/independent-round5-20261221/extra.mjs
  const bare = setSiteEvent(base, { kind: 'treasure', resolved: false });
  assert.throws(() => validate(bare, data), /Invalid site event/);
  assert.throws(() => encode(bare, data), /Invalid site event/);
  assert.throws(() => decode(rawEnvelope(bare), data), /Invalid site event/);

  // Cannot silently replace a valid live campaign via save()
  const storage = makeMemoryStorage();
  save(storage, base, data);
  const savedBefore = storage.getItem(SAVE_KEY);
  assert.throws(() => save(storage, bare, data), /Invalid site event/);
  assert.equal(storage.getItem(SAVE_KEY), savedBefore, 'Valid live save must remain intact');
  const loaded = load(storage, data);
  assert.equal(loaded.status, 'VALID');
  assert.equal(loaded.state.adventure.siteEvent.treasureGold, 243);

  // Missing/invalid treasure fields
  const cases = [
    ['missing treasureGold', { ...validEv, treasureGold: undefined }],
    ['null treasureBreakdown', { ...validEv, treasureBreakdown: null }],
    ['array treasureBreakdown', { ...validEv, treasureBreakdown: [243, 0, 243] }],
    ['missing treasureGear', { ...validEv, treasureGear: undefined }],
    ['null treasureGear', { ...validEv, treasureGear: null }],
    ['array treasureGear', { ...validEv, treasureGear: [] }],
    ['zero gold', { ...validEv, treasureGold: 0, treasureBreakdown: { base: 0, bonus: 0, total: 0 } }],
    ['negative gold', { ...validEv, treasureGold: -5, treasureBreakdown: { base: -5, bonus: 0, total: -5 } }],
    ['float gold', { ...validEv, treasureGold: 243.5, treasureBreakdown: { base: 243.5, bonus: 0, total: 243.5 } }],
    ['string gold', { ...validEv, treasureGold: '243', treasureBreakdown: { base: 243, bonus: 0, total: 243 } }],
    ['NaN gold', { ...validEv, treasureGold: NaN, treasureBreakdown: { base: NaN, bonus: 0, total: NaN } }],
    ['Infinity gold', { ...validEv, treasureGold: Infinity, treasureBreakdown: { base: Infinity, bonus: 0, total: Infinity } }],
    ['mismatched breakdown sum', { ...validEv, treasureBreakdown: { base: 200, bonus: 10, total: 243 } }],
    ['mismatched breakdown total', { ...validEv, treasureBreakdown: { base: 200, bonus: 0, total: 200 } }],
    ['negative bonus', { ...validEv, treasureBreakdown: { base: 250, bonus: -7, total: 243 } }],
    ['invalid gear kind', { ...validEv, treasureGear: { ...validEv.treasureGear, kind: 'artifact' } }],
    ['invalid gear slot', { ...validEv, treasureGear: { ...validEv.treasureGear, slot: 'wings' } }],
    ['invalid gear age -1', { ...validEv, treasureGear: { ...validEv.treasureGear, age: -1 } }],
    ['invalid gear age 8', { ...validEv, treasureGear: { ...validEv.treasureGear, age: 8 } }],
    ['invalid gear quality -1', { ...validEv, treasureGear: { ...validEv.treasureGear, quality: -1 } }],
    ['invalid gear quality 4', { ...validEv, treasureGear: { ...validEv.treasureGear, quality: 4 } }],
    ['invalid artifact id', { ...validEv, treasureArtifactId: 'no-such-artifact' }],
    ['prototype artifact id', { ...validEv, treasureArtifactId: 'toString' }],
    ['invalid salvageSlot', { ...validEv, salvageSlot: 'wings' }],
    ['wrong choice for treasure', { ...validEv, resolved: true, choice: 'pay' }],
    ['choice set while unresolved', { ...validEv, resolved: false, choice: 'claim' }],
    ['missing choice while resolved', { ...validEv, resolved: true, choice: null }],
    ['battlefield missing salvageSlot', { kind: 'battlefield', resolved: false, choice: null }],
    ['witch invalid spellId', { kind: 'witch', resolved: false, choice: null, spellId: 'meteor' }],
    ['witch prototype spellId', { kind: 'witch', resolved: false, choice: null, spellId: 'constructor' }],
  ];
  for (const [label, ev] of cases) {
    const cleanEv = structuredClone(ev);
    for (const k of Object.keys(cleanEv)) if (cleanEv[k] === undefined) delete cleanEv[k];
    const bad = setSiteEvent(base, cleanEv);
    assert.throws(() => validate(bad, data), /Invalid site event/, `validate() must reject: ${label}`);
    assert.throws(() => decode(rawEnvelope(bad), data), /Invalid site event/, `decode() must reject: ${label}`);
  }

  // Direct EXPLORE_SITE_EVENT must not fall back to 250g if treasureGold/gear/breakdown is missing
  assert.throws(
    () => act(bare, 'EXPLORE_SITE_EVENT', { siteId: 'ruin', choice: 'claim' }),
    /Invalid site event/,
  );
});

test('Round 6 Treasure: valid pre-breakdown legacy save adopts deterministically; legit lifecycle stays 243g and preserves bonuses/artifact', () => {
  const { state: base, geo, map } = reachGrasslandsRuin(2);
  const validEv = base.adventure.siteEvent;

  // Historical pre-breakdown format: valid gold + valid gear, genuinely absent treasureBreakdown
  const legacyEv = {
    kind: 'treasure',
    resolved: false,
    choice: null,
    salvageSlot: validEv.salvageSlot,
    treasureGold: validEv.treasureGold,
    treasureGear: structuredClone(validEv.treasureGear),
  };
  const legacyState = setSiteEvent(base, legacyEv);
  const adopted = decode(rawEnvelope(legacyState), data);
  assert.deepEqual(adopted.adventure.siteEvent.treasureBreakdown, {
    base: 243,
    bonus: 0,
    total: 243,
  });
  assert.deepEqual(
    adopted.adventureRegions.grasslands.siteEvent,
    adopted.adventure.siteEvent,
    'Active region siteEvent must stay consistent',
  );

  // Story/age change after freeze does not reprice; cancel preserves; claim grants gold + gear once
  const frozen = structuredClone(adopted);
  frozen.story.flags.conqueror = true;
  frozen.story.flags.crown = true;
  frozen.age = 3;
  const reloaded = decode(encode(frozen, data), data);
  const cancelled = act(reloaded, 'EXPLORE_SITE_EVENT', { siteId: 'ruin', choice: 'cancel' });
  assert.equal(cancelled.adventure.siteEvent.treasureGold, 243);
  assert.equal(cancelled.adventure.siteEvent.resolved, false);

  const goldBefore = cancelled.resources.gold;
  const invBefore = cancelled.inventory.length;
  const claimed = act(cancelled, 'EXPLORE_SITE_EVENT', { siteId: 'ruin', choice: 'claim' });
  assert.equal(claimed.resources.gold, goldBefore + 243);
  assert.equal(claimed.inventory.length, invBefore + 1);
  assert.equal(claimed.adventure.siteEvent.resolved, true);
  assert.equal(claimed.adventure.siteEvent.choice, 'claim');
  assert.deepEqual(claimed.adventureRegions.grasslands.siteEvent, claimed.adventure.siteEvent);
  assert.throws(() => act(claimed, 'EXPLORE_SITE_EVENT', { siteId: 'ruin', choice: 'claim' }), /already resolved/);

  // Decline lifecycle
  const declined = act(base, 'EXPLORE_SITE_EVENT', { siteId: 'ruin', choice: 'decline' });
  assert.equal(declined.adventure.siteEvent.resolved, true);
  assert.equal(declined.adventure.siteEvent.choice, 'decline');
  assert.equal(declined.resources.gold, base.resources.gold);

  // Find a seed with treasure bonus + optional artifact
  let artState = null;
  for (let seed = 1; seed < 500; seed++) {
    let s = act(fresh(seed, 'grasslands'), 'ENTER_ADVENTURE');
    s.story.flags.conqueror = true;
    s.story.flags.crown = true;
    const prev = previewRegionSiteEvent(s, data);
    if (prev.kind === 'treasure' && prev.treasureArtifactId && prev.treasureBreakdown.bonus > 0) {
      const g = worldGeo('grasslands', seed);
      const r = g.sites.find(x => x.id === 'ruin');
      const rt = routeTo(adventureMap(g), [s.adventure.x, s.adventure.y], r.approach);
      if (rt.cost > s.adventure.moves) s = act(s, 'END_DAY', {});
      artState = act(s, 'MOVE', { path: rt.cells });
      break;
    }
  }
  assert.ok(artState, 'Expected a seed producing treasure with bonus + artifact');
  const artEv = artState.adventure.siteEvent;
  const g0 = artState.resources.gold;
  const i0 = artState.inventory.length;
  const artClaimed = act(artState, 'EXPLORE_SITE_EVENT', { siteId: 'ruin', choice: 'claim' });
  assert.equal(artClaimed.resources.gold, g0 + artEv.treasureGold);
  assert.equal(artClaimed.inventory.length, i0 + 2, 'Must award both gear and artifact');
  assert.ok(artClaimed.inventory.some(item => item.kind === 'artifact' && item.artifactId === artEv.treasureArtifactId));

  // Pending guard blocks claim
  let guarded = act(fresh(2, 'grasslands'), 'ENTER_ADVENTURE');
  const guardCell = Object.entries(geo.anchors).find(([id]) => id.startsWith('guard-'))[1].map(Math.floor);
  guarded = walkTo(guarded, map, guardCell);
  assert.ok(guarded.adventure.pendingEncounter);
  assert.throws(() => act(guarded, 'EXPLORE_SITE_EVENT', { siteId: 'ruin', choice: 'claim' }), /Clear the guard/);
});

test('Round 6 Spell Learning: remote LEARN_SPELL/OFFER_SPELL blocked off-site, allowed on return, and town/shrine do not consume witch event', () => {
  // Seed 11 Mage Grasslands ruin -> witch offering haste (matches qa/independent-round5-20261221/extra.mjs)
  let { state: s, geo, map, ruin } = reachGrasslandsRuin(11, { originalSpellLearning: true });
  assert.equal(s.adventure.siteEvent.kind, 'witch');
  assert.equal(s.adventure.siteEvent.spellId, 'haste');
  const offeredSpell = s.adventure.siteEvent.spellId;

  // Walk away to [6,5] (open road, not town, not shrine, not any site)
  s = act(s, 'END_DAY', {});
  const away = geo.spawn || [6, 5];
  assert.ok(!geo.sites.some(x => String(x.approach) === String(away)));
  const awayRoute = routeTo(map, [s.adventure.x, s.adventure.y], away);
  s = act(s, 'MOVE', { path: awayRoute.cells });
  assert.deepEqual([s.adventure.x, s.adventure.y], away);
  assert.equal(s.adventure.siteEvent.resolved, false);

  // Off-site OFFER_SPELL and LEARN_SPELL MUST reject with zero debit & unresolved witch event
  const goldAway = s.resources.gold;
  const spellsAway = [...s.hero.spells];
  assert.throws(() => act(s, 'OFFER_SPELL', {}), /Reach a friendly settlement, shrine, or teacher/);
  assert.throws(() => act(s, 'LEARN_SPELL', { spellId: offeredSpell }), /Reach a friendly settlement, shrine, or teacher/);
  assert.equal(s.resources.gold, goldAway);
  assert.deepEqual(s.hero.spells, spellsAway);
  assert.equal(s.adventure.siteEvent.resolved, false);

  // Reload while away preserves unresolved witch event and keeps blocking off-site
  s = decode(encode(s, data), data);
  assert.equal(s.adventure.siteEvent.resolved, false);
  assert.throws(() => act(s, 'LEARN_SPELL', { spellId: offeredSpell }), /Reach a friendly settlement, shrine, or teacher/);

  // Learning at the friendly town does NOT consume the pending witch siteEvent
  const town = geo.sites.find(x => x.id === 'town');
  let atTownState = structuredClone(s);
  atTownState.adventure.x = town.approach[0];
  atTownState.adventure.y = town.approach[1];
  atTownState.adventureRegions.grasslands = structuredClone(atTownState.adventure);
  const afterTownLearn = act(atTownState, 'LEARN_SPELL', { spellId: offeredSpell });
  assert.equal(afterTownLearn.resources.gold, goldAway - 200);
  assert.ok(afterTownLearn.hero.spells.includes(offeredSpell));
  assert.equal(afterTownLearn.adventure.siteEvent.resolved, false, 'Friendly town training must not resolve pending witch event');
  assert.equal(afterTownLearn.adventureRegions.grasslands.siteEvent.resolved, false);

  // Learning at the shrine (different cell) does NOT consume the pending witch siteEvent
  const shrine = geo.sites.find(x => x.id === 'shrine');
  let atShrineState = structuredClone(s);
  atShrineState.adventure.x = shrine.approach[0];
  atShrineState.adventure.y = shrine.approach[1];
  atShrineState.adventureRegions.grasslands = structuredClone(atShrineState.adventure);
  const afterShrineLearn = act(atShrineState, 'LEARN_SPELL', { spellId: offeredSpell });
  assert.equal(afterShrineLearn.resources.gold, goldAway - 200);
  assert.ok(afterShrineLearn.hero.spells.includes(offeredSpell));
  assert.equal(afterShrineLearn.adventure.siteEvent.resolved, false, 'Shrine training must not resolve pending witch event');
  assert.equal(afterShrineLearn.adventureRegions.grasslands.siteEvent.resolved, false);

  // Pending guard blocks OFFER_SPELL and LEARN_SPELL even at witch/town/shrine
  let guarded = structuredClone(s);
  const guardCell = Object.entries(geo.anchors).find(([id]) => id.startsWith('guard-'))[1].map(Math.floor);
  guarded.adventure.x = town.approach[0];
  guarded.adventure.y = town.approach[1];
  guarded.adventure.pendingEncounter = {
    id: 'test-guard',
    cell: guardCell,
    origin: town.approach,
    status: 'UNRESOLVED_GUARD',
    pack: guarded.adventure.encounterPacks[guardCell.join(',')],
  };
  assert.throws(() => act(guarded, 'OFFER_SPELL', {}), /Clear the guard/);
  assert.throws(() => act(guarded, 'LEARN_SPELL', { spellId: offeredSpell }), /Clear the guard/);

  // Returning to the actual witch site [2,6] allows learning and resolves the witch event
  s = act(s, 'END_DAY', {});
  const backRoute = routeTo(map, [s.adventure.x, s.adventure.y], ruin.approach);
  s = act(s, 'MOVE', { path: backRoute.cells });
  assert.deepEqual([s.adventure.x, s.adventure.y], ruin.approach);
  s = decode(encode(s, data), data);
  const learned = act(s, 'LEARN_SPELL', { spellId: offeredSpell });
  assert.equal(learned.resources.gold, goldAway - 200);
  assert.ok(learned.hero.spells.includes(offeredSpell));
  assert.equal(learned.adventure.siteEvent.resolved, true);
  assert.equal(learned.adventure.siteEvent.choice, 'learn');
  assert.deepEqual(learned.adventureRegions.grasslands.siteEvent, learned.adventure.siteEvent);
});

test('Round 6 Client guards: no treasure +0/gear fallbacks, hostile Escape & focus restore, and compact roster-actions layout', () => {
  const main = fs.readFileSync('src/client/main.js', 'utf8');
  const css = fs.readFileSync('src/client/polish.css', 'utf8');

  // Treasure renderer must not fall back to ?? 0 or 'gear'
  assert.doesNotMatch(main, /siteEv\.treasureGold\s*\?\?\s*0/);
  assert.doesNotMatch(main, /:\s*'gear';/);

  // Hostile edge card dismiss restores focus and supports Escape
  assert.match(main, /function focusAfterHostileDismiss\(/);
  assert.match(main, /function dismissHostileCard\(/);
  assert.match(main, /closest\?\.\('\.adventure-edge-card--hostile'\)/);

  // Army inspector wraps reinforce + disband in .roster-actions and lays them side-by-side on compact landscape
  assert.match(main, /roster-actions/);
  assert.match(css, /\.roster-inspector \.roster-actions\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1\.55fr\)\s*minmax\(0,\s*1fr\)/);
  // Stat labels must have enough line-height (>=1.2) so descenders like 'g' in Damage are not clipped by overflow:hidden
  const dtMatches = [...css.matchAll(/\.roster-inspector\s+\.roster-stat\s+dt\s*\{[^}]*line-height:\s*([0-9.]+)/g)];
  assert.ok(dtMatches.length >= 2, 'Expected base and compact .roster-stat dt line-height rules');
  for (const m of dtMatches) {
    assert.ok(Number(m[1]) >= 1.2, `.roster-stat dt line-height ${m[1]} must be >= 1.2 to prevent descender clipping`);
  }
  // Retreat dialog dismiss must fall back to a visible tactical control instead of BODY when its menu panel closed
  assert.match(main, /const retreatWasRestoring = retreatRestorePending && !retreatOpen;/);
  assert.match(main, /inspect:tactical/);

  // Spellbook .sigil-name must have enough line-height (>=1.18) so descenders like 'g' in Lightning Bolt are not clipped
  const spellNameMatches = [...css.matchAll(/\.hero-spell-grid[^{]*button\.sigil\s+\.sigil-name\s*\{[^}]*line-height:\s*([0-9.]+)/g)];
  assert.ok(spellNameMatches.length >= 3, 'Expected base and compact .hero-spell-grid .sigil-name line-height rules');
  for (const m of spellNameMatches) {
    assert.ok(Number(m[1]) >= 1.18, `.sigil-name line-height ${m[1]} must be >= 1.18 to prevent descender clipping`);
  }

  // focusAfterHostileDismiss must try real interactive controls before falling back to #stage
  const focusFnMatch = main.match(/function focusAfterHostileDismiss\(\)\s*\{([\s\S]*?)\n\}/);
  assert.ok(focusFnMatch, 'focusAfterHostileDismiss must exist');
  const stageIdx = focusFnMatch[1].indexOf("'#stage'");
  const endDayIdx = focusFnMatch[1].indexOf('scene-end-day');
  const contextIdx = focusFnMatch[1].indexOf("'#context'");
  assert.ok(endDayIdx > 0 && contextIdx > 0 && stageIdx > endDayIdx && stageIdx > contextIdx,
    'focusAfterHostileDismiss must prefer interactive controls over #stage');
});
