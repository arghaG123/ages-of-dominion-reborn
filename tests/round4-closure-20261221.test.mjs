import test from 'node:test';
import assert from 'node:assert/strict';

import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import data from '../src/data/reference-data.json' with { type: 'json' };
import adventureWorlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import { newCampaign, command, previewRegionSiteEvent, validate } from '../src/core/campaign.js';
import { adventureGeometryForWorld } from '../src/core/navigation.js';
import { encode, decode } from '../src/core/save.js';
import { AGE_POWER } from '../src/core/mechanics.js';
import { drawHeroRoom, heroHallBackdrop, kitEra } from '../src/client/hero-room.js';
import { makeAssertion, evaluateJourneyLedger } from '../qa/pro-repair-20261221-1647/journey-ledger.mjs';

let seq = 0;
function act(s, type, payload = {}, now = s.clock) {
  seq += 1;
  return command(s, { id: `r4-${seq}`, type, payload }, now, data);
}

function fresh(seed = 5050, worldId = 'grasslands') {
  let s = newCampaign(contract, data, 1000, seed, worldId);
  s = act(s, 'SET_CLASS', { class: 'mage' });
  s.story.flags.enteredValley = true;
  return s;
}

function makeFakeElement() {
  return (tag, attrs = {}) => {
    const node = {
      tag,
      attributes: { ...attrs },
      children: [],
      append(...items) { this.children.push(...items); },
      setAttribute(k, v) { this.attributes[k] = v; },
      removeAttribute(k) { delete this.attributes[k]; },
    };
    return node;
  };
}

function findNodes(root, pred, out = []) {
  if (!root || typeof root !== 'object') return out;
  if (pred(root)) out.push(root);
  for (const ch of root.children || []) findNodes(ch, pred, out);
  return out;
}

test('Round 4 R06: treasure siteEvent freezes gold + treasureExtra, gear, and optional artifact across reload/flag edits', () => {
  let treasureState = null;
  for (let seed = 1; seed < 300; seed++) {
    let s = act(fresh(seed), 'ENTER_ADVENTURE');
    const ev = previewRegionSiteEvent(s, data);
    if (ev.kind === 'treasure') {
      const ruin = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds.find(w => w.id === 'grasslands'), s.seed).sites.find(x => x.id === 'ruin');
      s.adventure.x = ruin.approach[0];
      s.adventure.y = ruin.approach[1];
      treasureState = s;
      break;
    }
  }
  assert.ok(treasureState, 'Must find a seed producing treasure siteEvent');
  treasureState.story.flags.conqueror = true;
  treasureState.story.flags.crown = true;
  treasureState = act(treasureState, 'EXPLORE_SITE_EVENT', { choice: 'preview' });
  const ev = treasureState.adventure.siteEvent;
  assert.equal(ev.kind, 'treasure');
  assert.ok(Number.isInteger(ev.treasureGold) && ev.treasureGold > 0);
  assert.equal(ev.treasureBreakdown.base + ev.treasureBreakdown.bonus, ev.treasureGold);
  assert.ok(ev.treasureBreakdown.bonus > 0, 'conqueror + crown must add treasureExtra bonus at generation');
  assert.equal(ev.treasureGear.kind, 'gear');
  assert.ok([1, 2].includes(ev.treasureGear.quality));

  // Cancel and mutate flags off: stored offer MUST remain frozen (never repriced or rerolled)
  const frozenGold = ev.treasureGold;
  const frozenGear = structuredClone(ev.treasureGear);
  const frozenArt = ev.treasureArtifactId ?? null;
  treasureState = act(treasureState, 'EXPLORE_SITE_EVENT', { choice: 'cancel' });
  treasureState.story.flags.conqueror = false;
  treasureState.story.flags.crown = false;
  treasureState = decode(encode(treasureState, data), data);
  assert.equal(treasureState.adventure.siteEvent.treasureGold, frozenGold);
  assert.deepEqual(treasureState.adventure.siteEvent.treasureGear, frozenGear);
  assert.equal(treasureState.adventure.siteEvent.treasureArtifactId ?? null, frozenArt);

  // Claim once atomically
  const goldBefore = treasureState.resources.gold;
  const invBefore = treasureState.inventory.length;
  treasureState = act(treasureState, 'EXPLORE_SITE_EVENT', { choice: 'claim' });
  assert.equal(treasureState.resources.gold, goldBefore + frozenGold);
  assert.equal(treasureState.inventory.length, invBefore + 1 + (frozenArt ? 1 : 0));
  assert.equal(treasureState.adventure.siteEvent.resolved, true);
  assert.equal(validate(treasureState, data), true);

  // Duplicate claim rejected
  assert.throws(() => act(treasureState, 'EXPLORE_SITE_EVENT', { choice: 'claim' }), /already resolved/);
});

test('Round 4 R06: START_ADVENTURE_DEFENSE supports 3-wave ambush and 5-wave boss garrison plus invalid mode rejection', () => {
  const mkHostile = () => {
    let s = act(fresh(7711, 'underworld'), 'ENTER_ADVENTURE');
    const town = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds.find(w => w.id === 'underworld'), s.seed).sites.find(x => x.id === 'town');
    s.adventure.x = town.approach[0];
    s.adventure.y = town.approach[1];
    return s;
  };

  // Invalid mode rejected cleanly
  const badState = mkHostile();
  assert.throws(() => act(badState, 'START_ADVENTURE_DEFENSE', { siteId: 'town', mode: 'invalid' }), /Invalid adventure defense mode/);
  assert.equal(badState.defense, null);

  // Ambush: 3 waves, boss: false
  const ambush = act(mkHostile(), 'START_ADVENTURE_DEFENSE', { siteId: 'town', mode: 'ambush' });
  assert.equal(ambush.defense.waves, 3);
  assert.equal(ambush.defense.boss, false);
  assert.equal(ambush.defense.adventureDefenseMode, 'ambush');
  assert.equal(ambush.defense.baseReward.gold, 180);
  assert.equal(ambush.defense.baseReward.stone, 120);
  assert.equal(validate(ambush, data), true);

  // Garrison: 5 waves, boss: true
  const garrison = act(mkHostile(), 'START_ADVENTURE_DEFENSE', { siteId: 'town', mode: 'garrison' });
  assert.equal(garrison.defense.waves, 5);
  assert.equal(garrison.defense.boss, true);
  assert.equal(garrison.defense.adventureDefenseMode, 'garrison');
  assert.ok(garrison.defense.queue.some(e => e.boss === true));
  assert.equal(validate(garrison, data), true);
});

test('Round 4 Hero Room: every era hall and body pin all three compass-dais shifts', () => {
  const el = makeFakeElement();
  const modes = [
    { name: 'normal', hallX: 0, panelOpen: false, inventoryMode: false, daisX: 688 },
    { name: 'panel', hallX: -218, panelOpen: true, inventoryMode: false, daisX: 470 },
    { name: 'inventory', hallX: -312, panelOpen: false, inventoryMode: true, daisX: 376 },
  ];
  for (const age of [0, 3, 4, 7]) {
    const hall = heroHallBackdrop(age);
    assert.equal(hall.era, kitEra(age));
    assert.deepEqual(hall.daisCenter, [688, 582]);
    for (const mode of modes) {
      const state = fresh(4444);
      state.hero.class = 'healer';
      state.age = age;
      const world = el('svg', {});
      const stage = drawHeroRoom(world, el, {
        state, data,
        cssScale: 0.9375,
        portraitCard: () => null,
        pendingPortrait: () => null,
        inventoryMode: mode.inventoryMode,
        panelOpen: mode.panelOpen,
      });
      const hallImage = findNodes(world, n => n.tag === 'image' && n.attributes?.['data-hall-backdrop'])[0];
      const bodyImg = findNodes(world, n => n.tag === 'image' && n.attributes?.['data-body'])[0];
      assert.ok(hallImage && bodyImg);
      assert.equal(hallImage.attributes['data-hall-backdrop'], kitEra(age));
      assert.equal(Number(hallImage.attributes.x), mode.hallX);
      const footX = Number(bodyImg.attributes.x) + Number(bodyImg.attributes.width) * 0.5;
      const footY = Number(bodyImg.attributes.y) + Number(bodyImg.attributes.height) * 0.931373;
      assert.ok(Math.abs(footX - mode.daisX) < 0.001, `${mode.name} age ${age} foot X=${footX}`);
      assert.ok(Math.abs(footY - 582) < 0.001, `${mode.name} age ${age} foot Y=${footY}`);
      assert.equal(stage.figure.x, 688 + mode.hallX);
    }
  }
});

test('Round 4 Balance audit: AGE_POWER remains pinned to source equation values', () => {
  assert.deepEqual(AGE_POWER, [0.91, 0.99, 1.17, 1.06, 0.99, 0.74, 0.68, 0.72]);
});

test('Round 4 Ledger validator: rejects missing, partial, failed, filtered, stale, and mixed-ID phases', () => {
  const req = {
    J16: ['j16.slots_1_2_3_distinguishable', 'j16.damaged_live_and_quota_recovery'],
    J18: ['j18.same_campaign_id_a_to_b_to_c', 'j18.export_decode_relaunch_continue'],
  };
  // 1. Missing / filtered (D-only cannot pass J16, C-only cannot pass J18)
  const partial = evaluateJourneyLedger({
    assertions: [
      makeAssertion({ id: 'j16.slots_1_2_3_distinguishable', phase: 'D', status: 'PASS', campaignId: 'c1', revision: 5, inputs: 'slot3', expected: 'c1', observed: 'c1', evidence: 'ok.json', snapshotHash: 'H1' }),
    ],
    expectedSnapshotHash: 'H1',
    requiredMap: req,
  });
  assert.equal(partial.journeys.J16.status, 'UNVERIFIED');
  assert.equal(partial.journeys.J18.status, 'UNVERIFIED');
  assert.equal(partial.summary.complete, false);

  // 2. Failed blocks PASS even if retried
  const failed = evaluateJourneyLedger({
    assertions: [
      makeAssertion({ id: 'j16.slots_1_2_3_distinguishable', phase: 'D', status: 'FAIL', campaignId: 'c1', revision: 5, inputs: 'a', expected: '1', observed: '2', evidence: 'ok.json', snapshotHash: 'H1' }),
      makeAssertion({ id: 'j16.slots_1_2_3_distinguishable', phase: 'D', status: 'PASS', campaignId: 'c1', revision: 6, inputs: 'a', expected: '1', observed: '1', evidence: 'ok.json', snapshotHash: 'H1' }),
      makeAssertion({ id: 'j16.damaged_live_and_quota_recovery', phase: 'D', status: 'PASS', campaignId: 'c1', revision: 6, inputs: 'b', expected: 'ok', observed: 'ok', evidence: 'ok.json', snapshotHash: 'H1' }),
    ],
    expectedSnapshotHash: 'H1',
    requiredMap: req,
  });
  assert.equal(failed.journeys.J16.status, 'FAIL');

  // 3. Stale snapshot hash demotes PASS to UNVERIFIED
  const stale = evaluateJourneyLedger({
    assertions: [
      makeAssertion({ id: 'j18.same_campaign_id_a_to_b_to_c', phase: 'C', status: 'PASS', campaignId: 'witness-1', revision: 10, inputs: 'id', expected: 'witness-1', observed: 'witness-1', evidence: 'ok.json', snapshotHash: 'OLD' }),
    ],
    expectedSnapshotHash: 'NEW',
    expectedWitnessCampaignId: 'witness-1',
    requiredMap: req,
  });
  assert.equal(stale.journeys.J18.status, 'UNVERIFIED');

  // 4. Mixed campaign IDs demote PASS to UNVERIFIED
  const mixed = evaluateJourneyLedger({
    assertions: [
      makeAssertion({ id: 'j18.same_campaign_id_a_to_b_to_c', phase: 'A', status: 'PASS', campaignId: 'a3059f50', revision: 1, inputs: 'id', expected: 'a3059f50', observed: 'a3059f50', evidence: 'ok.json', snapshotHash: 'H1' }),
      makeAssertion({ id: 'j18.export_decode_relaunch_continue', phase: 'C', status: 'PASS', campaignId: '0eb9e3ed', revision: 200, inputs: 'id', expected: '0eb9e3ed', observed: '0eb9e3ed', evidence: 'ok.json', snapshotHash: 'H1' }),
    ],
    expectedSnapshotHash: 'H1',
    expectedWitnessCampaignId: '0eb9e3ed',
    requiredMap: req,
  });
  assert.equal(mixed.journeys.J18.status, 'UNVERIFIED');

  // 5. Missing evidence file demotes PASS to UNVERIFIED
  const missingEv = evaluateJourneyLedger({
    assertions: [
      makeAssertion({ id: 'j16.slots_1_2_3_distinguishable', phase: 'D', status: 'PASS', campaignId: 'c1', revision: 5, inputs: 'a', expected: 'ok', observed: 'ok', evidence: 'missing.json', snapshotHash: 'H1' }),
      makeAssertion({ id: 'j16.damaged_live_and_quota_recovery', phase: 'D', status: 'PASS', campaignId: 'c1', revision: 5, inputs: 'b', expected: 'ok', observed: 'ok', evidence: 'present.json', snapshotHash: 'H1' }),
    ],
    expectedSnapshotHash: 'H1',
    evidenceExists: p => p === 'present.json',
    requiredMap: req,
  });
  assert.equal(missingEv.journeys.J16.status, 'UNVERIFIED');
});
