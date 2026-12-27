import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import test from 'node:test';
import { newCampaign, command } from '../src/core/campaign.js';
import { decode, encode } from '../src/core/save.js';
import { IndexedDBStorageAdapter } from '../src/core/storage-adapter.js';
import { adventureGeometryForWorld } from '../src/core/navigation.js';
import { playOut } from '../src/core/battle.js';
import { DISPLAY_HEIGHT, SIZE_LADDER, rowDepthScale, spriteWorldSize } from '../src/client/adventure-presentation.js';
import data from '../src/data/reference-data.json' with { type: 'json' };
import worlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import contract from '../src/data/implementation-contract.json' with { type: 'json' };

const sha256File = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');

test('Round 3 (Reward offers): Cache offers freeze final amount at generation and never reprice on claim or flag change', () => {
  const cases = [
    ['none', 'wood', 0],
    ['independent', 'wood', 0.25],
    ['independent', 'stone', 0.25],
    ['green', 'food', 0.25],
    ['industry', 'gold', 0.2],
  ];
  for (const [flag, resId, expectedBonusRate] of cases) {
    // A. Flag set BEFORE offer generation: bonus baked into stored offer + breakdown once
    let sBefore = newCampaign(contract, data, 1000, 4201, 'grasslands');
    if (flag !== 'none') sBefore.story.flags[flag] = true;
    sBefore = command(sBefore, { id: `enter-b-${flag}-${resId}`, type: 'ENTER_ADVENTURE', payload: {} }, sBefore.clock, data);
    const anchor = adventureGeometryForWorld(contract.geometry.adventure, worlds.find(w => w.id === sBefore.adventureWorldId), sBefore.seed).anchors[resId];
    sBefore.adventure.x = Math.floor(anchor[0]);
    sBefore.adventure.y = Math.floor(anchor[1]);
    sBefore = decode(encode(sBefore, data), data);

    const breakdown = sBefore.adventure.cacheOfferBreakdown[resId];
    assert.equal(sBefore.adventure.cacheOffersFrozen, true);
    assert.equal(breakdown.bonus, Math.round(breakdown.base * expectedBonusRate));
    assert.equal(breakdown.total, breakdown.base + breakdown.bonus);
    assert.equal(sBefore.adventure.cacheOffers[resId], breakdown.total);

    const pre = sBefore.resources[resId];
    const claimed = decode(encode(command(sBefore, { id: `claim-b-${flag}-${resId}`, type: 'CLAIM_ADVENTURE_CACHE', payload: { id: resId } }, sBefore.clock, data), data), data);
    assert.equal(claimed.resources[resId] - pre, breakdown.total, `Expected ${flag} ${resId} to pay frozen total`);
    assert.throws(() => command(claimed, { id: `repeat-b-${flag}-${resId}`, type: 'CLAIM_ADVENTURE_CACHE', payload: { id: resId } }, claimed.clock, data), /Cache already collected/);

    // B. Flag set AFTER offer generation: stored offer is NEVER repriced!
    if (flag !== 'none') {
      let sAfter = command(newCampaign(contract, data, 1000, 4201, 'grasslands'), { id: `enter-a-${flag}-${resId}`, type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);
      const originalOffer = sAfter.adventure.cacheOffers[resId];
      sAfter.story.flags[flag] = true;
      sAfter.adventure.x = Math.floor(anchor[0]);
      sAfter.adventure.y = Math.floor(anchor[1]);
      sAfter = decode(encode(sAfter, data), data);
      assert.equal(sAfter.adventure.cacheOffers[resId], originalOffer, 'Flag set after offer must not reprice offer');
      const preAfter = sAfter.resources[resId];
      const claimedAfter = command(sAfter, { id: `claim-a-${flag}-${resId}`, type: 'CLAIM_ADVENTURE_CACHE', payload: { id: resId } }, sAfter.clock, data);
      assert.equal(claimedAfter.resources[resId] - preAfter, originalOffer, 'Claim must pay exact stored offer without retroactive flag bonus');
    }
  }
});

test('Round 3 (Reward offers): Duel offers freeze spoils once, match preview/result/settlement, and survive reload/cancel/flag edits', () => {
  let s = newCampaign(contract, data, 1000, 4201, 'grasslands');
  s.story.flags.conqueror = true;
  s.story.flags.industry = true;
  s.story.flags.gunline = true;
  s.story.flags.green = true;
  s.army = [{ id: 'army-strong', kind: 'role', type: 'melee', age: 6, count: 40, rank: 3, xp: 500 }];

  s = command(s, { id: 'p1', type: 'PREVIEW_DUEL', payload: {} }, s.clock, data);
  const offer = structuredClone(s.war.duelOffer);
  assert.equal(offer.spoilsApplied, true);
  assert.ok(offer.baseReward && offer.reward.gold > offer.baseReward.gold);
  assert.ok(offer.reward.food > offer.baseReward.food);

  // Cancel & reload keep exact frozen offer
  s = command(s, { id: 'd-open', type: 'START_DUEL', payload: {} }, s.clock, data);
  assert.deepEqual(s.battle.reward, offer.reward);
  assert.equal(s.battle.spoilsApplied, true);
  s = command(s, { id: 'd-cancel', type: 'CANCEL_BATTLE_SETUP', payload: {} }, s.clock, data);
  s = decode(encode(s, data), data);
  assert.deepEqual(s.war.duelOffer, offer);

  // Toggle flags off AFTER offer generation -> must NOT reprice offer or settlement
  s.story.flags.conqueror = false;
  s.story.flags.industry = false;
  s.story.flags.gunline = false;
  s.story.flags.green = false;

  s = command(s, { id: 'd-open2', type: 'START_DUEL', payload: {} }, s.clock, data);
  s = command(s, { id: 'd-auto-dep', type: 'AUTO_DEPLOY_BATTLE', payload: {} }, s.clock, data);
  s = command(s, { id: 'd-begin', type: 'START_DEPLOYED_BATTLE', payload: {} }, s.clock, data);
  s.battle = playOut(s.battle, { spells: Object.entries(data.SPELLS).map(([id, sp]) => ({ ...sp, id })) });
  assert.equal(s.battle.outcome.winner, 'p');

  const gBefore = s.resources.gold;
  const fBefore = s.resources.food;
  const settled = decode(encode(command(s, { id: 'd-settle', type: 'SETTLE_BATTLE', payload: {} }, s.clock, data), data), data);
  assert.equal(settled.resources.gold - gBefore, offer.reward.gold, 'Settled gold must equal frozen preview total');
  assert.equal(settled.resources.food - fBefore, offer.reward.food, 'Settled food must equal frozen preview total');
  assert.equal(settled.war.duelOffer, null);
});

test('Round 3 (Reward offers): Legacy stored cacheOffers and duelOffers are never repriced on load or settlement', () => {
  const cpPath = 'qa/pro-repair-20261214-1600/.tmp-profiles/journeyc-checkpoints/witness-c-future-age7.json';
  assert.ok(fs.existsSync(cpPath), `Required legacy checkpoint missing: ${cpPath}`);
  let cp = decode(fs.readFileSync(cpPath, 'utf8'), data);
  const storedGoldOffer = cp.adventure.cacheOffers.gold;
  assert.equal(storedGoldOffer, 652);
  const anchor = adventureGeometryForWorld(contract.geometry.adventure, worlds.find(w => w.id === cp.adventureWorldId), cp.seed).anchors.gold;
  [cp.adventure.x, cp.adventure.y] = anchor.map(Math.floor);
  const before = cp.resources.gold;
  const after = command(cp, { id: 'legacy-gold-claim', type: 'CLAIM_ADVENTURE_CACHE', payload: { id: 'gold' } }, cp.clock, data);
  assert.equal(after.resources.gold - before, 652, 'Legacy Day 88 cache offer must pay stored 652, not 782');
});

test('Round 3 (Storage adapter): Single abort handler and real synchronous error preservation in commit/replace', async () => {
  const src = fs.readFileSync('src/core/storage-adapter.js', 'utf8');
  assert.ok(!src.includes('tx.onabort = tx.onerror = () => reject(new Error(\'commit transaction aborted'), 'Must not overwrite tx.onabort in commit');
  assert.ok(!src.includes('tx.onabort = tx.onerror = () => reject(new Error(\'replace transaction aborted'), 'Must not overwrite tx.onabort in replace');
  assert.match(src, /let casMismatch = false;/, 'Must distinguish real CAS mismatch from write/quota failure');

  // Verify in-memory adapter rejects genuine stale head with CAS head mismatch
  const adapter = new IndexedDBStorageAdapter(null, 'round3-mem-test');
  const s1 = newCampaign(contract, data, 1000, 4201, 'grasslands');
  const raw1 = encode(s1, data);
  const h1 = await adapter.replace(null, raw1, data);
  const s2 = structuredClone(s1); s2.revision += 1;
  await adapter.commit(h1, encode(s2, data), data);
  const sStale = structuredClone(s1); sStale.revision += 2;
  await assert.rejects(() => adapter.commit(h1, encode(sStale, data), data), /CAS head mismatch/);
});

test('Round 3 (Art & catalog integrity): Siege Knight matte, leveled Tank, Plasma Blade icon, and Healer/Ranger clean variants match hashes', () => {
  const ov = JSON.parse(fs.readFileSync('src/data/plate-overrides-20261007.json', 'utf8'));
  const sk = ov.troops['3-heavy'];
  assert.equal(sk.file, 'assets/derivatives/visual-repair-20261221/troops/troop-medieval-heavy.png');
  assert.equal(sha256File(sk.file), sk.sha256);

  const tk = ov.troops['6-heavy'];
  assert.equal(tk.file, 'assets/derivatives/visual-repair-20261221/troops/troop-modern-heavy.png');
  assert.equal(sha256File(tk.file), tk.sha256);

  const gi = JSON.parse(fs.readFileSync('src/data/gear-icons-20261007.json', 'utf8'));
  const fw = gi.icons.find(i => i.id === 'gear-future-weapon');
  assert.equal(fw.file, 'assets/derivatives/visual-repair-20261221/gear/gear-future-plasma-blade-icon.png');
  assert.equal(sha256File(fw.file), fw.sha256);

  const heroRoom = fs.readFileSync('src/client/hero-room.js', 'utf8');
  const hlFile = 'assets/derivatives/visual-repair-20261221/bodies/class-healer-mech-nooffhand.png';
  const rgFile = 'assets/derivatives/visual-repair-20261221/bodies/class-ranger-ancient-v2-nobow.png';
  assert.ok(heroRoom.includes(sha256File(hlFile)), 'hero-room.js must match Healer no-offhand SHA256');
  assert.ok(heroRoom.includes(sha256File(rgFile)), 'hero-room.js must match Ranger no-bow SHA256');
});

test('Round 3 (Compact UI & exit sizing): Exit heights stay within 72-92px across rows, Hero tabs >=44px, Army fonts >=12px', () => {
  assert.ok(DISPLAY_HEIGHT.exit >= SIZE_LADDER.exit[0] && DISPLAY_HEIGHT.exit <= SIZE_LADDER.exit[1]);
  for (let row = 0; row <= 9; row++) {
    const h = spriteWorldSize({ category: 'exit', width: 143, height: 262 }).height * rowDepthScale(row, 10);
    assert.ok(h >= 72 && h <= 92, `Exit height at row ${row} was ${h.toFixed(1)}px, expected 72-92px`);
  }
  const css = fs.readFileSync('src/client/polish.css', 'utf8');
  assert.match(css, /\.hero-detail-tab\s*\{\s*min-height:\s*44px;/);
  assert.match(css, /\.adventure-army-summary\s*\{[\s\S]*?min-height:\s*44px;/);
  assert.match(css, /#app\[data-view="kingdom"\] #tutorial-banner\s*\{[\s\S]*?bottom:\s*8px;/);
  const main = fs.readFileSync('src/client/main.js', 'utf8');
  assert.doesNotMatch(main, /· \$\{subject\.xp\} XP · \$\{subject\.id\}/);
});
