import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import data from '../src/data/reference-data.json' with { type: 'json' };
import adventureWorlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import { newCampaign, command, previewRegionSiteEvent, validate } from '../src/core/campaign.js';
import { adventureGeometryForWorld, adventureMap, routeTo } from '../src/core/navigation.js';
import { encode, decode } from '../src/core/save.js';

let seq = 0;
function act(s, type, payload = {}, now = s.clock) {
  seq += 1;
  return command(s, { id: `r5-${seq}`, type, payload }, now, data);
}

function fresh(seed = 2, worldId = 'grasslands') {
  let s = newCampaign(contract, data, 1000, seed, worldId);
  s = act(s, 'SET_CLASS', { class: 'mage' });
  s.story.flags.enteredValley = true;
  return s;
}

function worldGeo(worldId, seed) {
  return adventureGeometryForWorld(
    contract.geometry.adventure,
    adventureWorlds.find(w => w.id === worldId),
    seed,
  );
}

function hostAtTown(seed = 7711) {
  let s = act(fresh(seed, 'underworld'), 'ENTER_ADVENTURE');
  const town = worldGeo('underworld', s.seed).sites.find(x => x.id === 'town');
  s.adventure.x = town.approach[0];
  s.adventure.y = town.approach[1];
  return s;
}

function playDefenseToEnd(s, maxTicks = 2500) {
  for (let i = 0; i < maxTicks && s.defense && s.defense.status !== 'RESOLVED'; i++) {
    if (s.defense.status === 'PREP' || s.defense.phase === 'place') {
      s = act(s, 'BEGIN_DEFENSE_WAVE', {});
    } else {
      s = act(s, 'DEFENSE', { dt: 0.25, speed: 2 });
    }
  }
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

test('Round 5 Ambush: 3 waves, ZERO bosses in queue, persists across reload, win sets ambush-cleared without capturing town', () => {
  let s = hostAtTown();
  s = act(s, 'START_ADVENTURE_DEFENSE', { siteId: 'town', mode: 'ambush' });
  assert.equal(s.defense.waves, 3);
  assert.equal(s.defense.boss, false);
  assert.equal(s.defense.adventureDefenseMode, 'ambush');
  const bosses = s.defense.queue.filter(e => e.boss === true);
  assert.equal(bosses.length, 0, `Expected 0 bosses in ambush queue, found ${bosses.map(b => b.id).join(',')}`);
  assert.equal(validate(s, data), true);

  // Reload preserves zero bosses and ambush mode
  s = decode(encode(s, data), data);
  assert.equal(s.defense.boss, false);
  assert.equal(s.defense.adventureDefenseMode, 'ambush');
  assert.equal(s.defense.queue.filter(e => e.boss === true).length, 0);

  // Play a REAL unforced ambush win with valid tier-7 towers (and verify ZERO bosses + ambush-cleared flag, NOT town capture)
  const fams = Object.keys(data.TOWERS);
  let strong = hostAtTown(7711);
  strong.towers = [
    { id: 't1', fam: fams[0], tier: 7, rank: 0, xp: 0 },
    { id: 't2', fam: fams[1] || fams[0], tier: 7, rank: 0, xp: 0 },
    { id: 't3', fam: fams[2] || fams[0], tier: 7, rank: 0, xp: 0 },
    { id: 't4', fam: fams[3] || fams[0], tier: 7, rank: 0, xp: 0 },
  ];
  strong.army = [{ id: 'a1', kind: 'role', type: 'melee', age: 3, count: 40, rank: 0, xp: 0 }];
  strong = act(strong, 'START_ADVENTURE_DEFENSE', { siteId: 'town', mode: 'ambush' });
  assert.equal(strong.defense.waves, 3);
  assert.equal(strong.defense.queue.filter(e => e.boss === true).length, 0);
  strong = act(strong, 'AUTO_PLACE_DEFENSE', {});
  strong = playDefenseToEnd(strong);
  assert.equal(strong.defense.winner, 'p', `Expected real ambush victory, got ${strong.defense.winner} (core=${strong.defense.core})`);
  strong = act(strong, 'SETTLE_DEFENSE', {});
  assert.equal(strong.story.flags['ambush-cleared:underworld:town'], true);
  assert.ok(!strong.adventure.capturedSettlements.includes('town'), 'Ambush win must NOT capture hostile town');
  assert.equal(validate(strong, data), true);

  // Garrison still available after ambush win and captures town on real win
  let g = act(strong, 'START_ADVENTURE_DEFENSE', { siteId: 'town', mode: 'garrison' });
  assert.equal(g.defense.waves, 5);
  assert.equal(g.defense.boss, true);
  assert.equal(g.defense.queue.filter(e => e.boss === true).length, 1);
  g = act(g, 'AUTO_PLACE_DEFENSE', {});
  g = playDefenseToEnd(g);
  assert.equal(g.defense.winner, 'p', `Expected real garrison victory, got ${g.defense.winner} (core=${g.defense.core})`);
  g = act(g, 'SETTLE_DEFENSE', {});
  assert.ok(g.adventure.capturedSettlements.includes('town'), 'Garrison win must capture hostile town');
});

test('Round 5 Ambush retreat and defeat leave town uncaptured and unflagged', () => {
  // Real RETREAT_DEFENSE
  let sr = act(hostAtTown(7722), 'START_ADVENTURE_DEFENSE', { siteId: 'town', mode: 'ambush' });
  sr = act(sr, 'AUTO_PLACE_DEFENSE', {});
  sr = act(sr, 'BEGIN_DEFENSE_WAVE', {});
  sr = act(sr, 'DEFENSE', { dt: 0.5, speed: 1 });
  sr = act(sr, 'RETREAT_DEFENSE', { confirm: true });
  assert.equal(sr.defense.winner, 'retreat');
  sr = act(sr, 'SETTLE_DEFENSE', {});
  assert.ok(!sr.adventure.capturedSettlements.includes('town'));
  assert.ok(!sr.story.flags['ambush-cleared:underworld:town']);

  // Real enemy defeat (no towers placed)
  let sd = hostAtTown(7723);
  sd.towers = [];
  sd = act(sd, 'START_ADVENTURE_DEFENSE', { siteId: 'town', mode: 'ambush' });
  sd = playDefenseToEnd(sd);
  assert.equal(sd.defense.winner, 'e', `Expected natural defeat with no towers, got ${sd.defense.winner}`);
  sd = act(sd, 'SETTLE_DEFENSE', {});
  assert.ok(!sd.adventure.capturedSettlements.includes('town'));
  assert.ok(!sd.story.flags['ambush-cleared:underworld:town']);
});

test('Round 5 Treasure: omitted siteId rejected off-site, landing freezes offer at 243g for seed 2 grasslands ruin, flag edits never reprice', () => {
  // Verify seed 2 grasslands produces treasure
  let s = act(fresh(2, 'grasslands'), 'ENTER_ADVENTURE');
  assert.equal(previewRegionSiteEvent(s, data).kind, 'treasure');
  assert.equal(s.adventure.siteEvent ?? null, null, 'Spawn cell must not auto-create siteEvent');

  // Omitted siteId at spawn [6,5] must reject
  assert.throws(
    () => act(s, 'EXPLORE_SITE_EVENT', { choice: 'claim' }),
    /Reach the exploration site first/,
  );
  assert.throws(
    () => act(s, 'EXPLORE_SITE_EVENT', { choice: 'preview' }),
    /Reach the exploration site first/,
  );

  // Move to ruin approach via real MOVE command (no teleport)
  const geo = worldGeo('grasslands', s.seed);
  const map = adventureMap(geo);
  const ruin = geo.sites.find(site => site.id === 'ruin');
  const found = routeTo(map, [s.adventure.x, s.adventure.y], ruin.approach);
  assert.ok(found && found.cells.length > 0, 'Must have legal path from spawn to grasslands ruin');
  const stepPath = found.cells;
  if (found.cost > s.adventure.moves) {
    s = act(s, 'END_DAY', {});
  }
  s = act(s, 'MOVE', { path: stepPath });
  assert.deepEqual([s.adventure.x, s.adventure.y], ruin.approach);
  assert.ok(s.adventure.siteEvent, 'MOVE onto eligible site must freeze siteEvent immediately');
  assert.equal(s.adventure.siteEvent.kind, 'treasure');
  assert.equal(s.adventure.siteEvent.treasureGold, 243);
  assert.equal(s.adventure.siteEvent.treasureBreakdown.base, 243);
  assert.equal(s.adventure.siteEvent.treasureBreakdown.bonus, 0);

  // Mutating flags after offer was frozen and reloading must NOT reprice treasure
  s.story.flags.conqueror = true;
  s.story.flags.crown = true;
  s = decode(encode(s, data), data);
  assert.equal(s.adventure.siteEvent.treasureGold, 243);

  // Cancel preserves frozen offer
  s = act(s, 'EXPLORE_SITE_EVENT', { siteId: 'ruin', choice: 'cancel' });
  assert.equal(s.adventure.siteEvent.treasureGold, 243);
  assert.equal(s.adventure.siteEvent.resolved, false);

  // Claim grants exactly frozen 243g and rejects repeat
  const goldBefore = s.resources.gold;
  s = act(s, 'EXPLORE_SITE_EVENT', { siteId: 'ruin', choice: 'claim' });
  assert.equal(s.resources.gold, goldBefore + 243);
  assert.equal(s.adventure.siteEvent.resolved, true);
  assert.throws(() => act(s, 'EXPLORE_SITE_EVENT', { siteId: 'ruin', choice: 'claim' }), /already resolved/);

  // Malformed siteEvent rejected by validate()
  const bad = structuredClone(s);
  bad.adventure.siteEvent.treasureBreakdown.total = 9999;
  assert.throws(() => validate(bad, data), /Invalid site event/);

  // Pending guard blocks EXPLORE_SITE_EVENT (reach real guard via legal multi-day MOVE)
  let guarded = act(fresh(2, 'grasslands'), 'ENTER_ADVENTURE');
  const guardEntry = Object.entries(geo.anchors).find(([id]) => id.startsWith('guard-'));
  const guardCell = guardEntry[1].map(Math.floor);
  guarded = walkTo(guarded, map, guardCell);
  assert.ok(guarded.adventure.pendingEncounter, 'Walking onto guard must create pendingEncounter');
  assert.throws(() => act(guarded, 'EXPLORE_SITE_EVENT', { siteId: 'ruin', choice: 'claim' }), /Clear the guard/);
});

test('Round 5 Client guards: main.js avoids previewRegionSiteEvent, dismisses hostile card cleanly, and avoids duplicate tactical ×N', () => {
  const main = fs.readFileSync('src/client/main.js', 'utf8');
  assert.doesNotMatch(main, /previewRegionSiteEvent/, 'main.js must not call previewRegionSiteEvent in renderers');
  assert.match(main, /dismissedHostileKey\s*=\s*hostileVisitKey\(\)/, 'Go around must dismiss hostile card for this visit');
  assert.match(main, /maybePersistSiteEvent\(/, 'Old saves on eligible site must persist siteEvent via post-render microtask');
  assert.match(main, /\/×\\d\+\/\.test\(rawTitle\)/, 'buildTacticalHoverInfo must replace embedded ×N instead of appending duplicate');
});
