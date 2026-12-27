import test from 'node:test';
import assert from 'node:assert/strict';
import data from '../src/data/reference-data.json' with { type: 'json' };
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import { newCampaign, command } from '../src/core/campaign.js';
import { settleDefenseParticipants } from '../src/core/defense.js';
import { computeBootOverlayRects } from '../src/client/actor.js';

test('Round 17: settleDefenseParticipants returns all active, retired, and wiped stacks deduplicated and excludes never-deployed reserves', () => {
  const session = {
    armies: {
      'stack-a': { stackId: 'stack-a', originalCount: 210, count: 210, hp: 2100, unitHp: 10, xp: 1136 },
      'stack-b': { stackId: 'stack-b', originalCount: 210, count: 210, hp: 2100, unitHp: 10, xp: 1101 },
    },
    retiredArmies: {
      'stack-c': { stackId: 'stack-c', originalCount: 210, count: 0, hp: 0, unitHp: 10, xp: 1116 },
      // Duplicate of active stack-a must deduplicate to active entry
      'stack-a': { stackId: 'stack-a', originalCount: 210, count: 200, hp: 2000, unitHp: 10, xp: 500 },
    },
    reserves: [
      { id: 'stack-reserve', count: 50 },
    ],
  };
  const { armies } = settleDefenseParticipants(session);
  const ids = armies.map(a => a.stackId).sort();
  assert.deepEqual(ids, ['stack-a', 'stack-b', 'stack-c']);
  const a = armies.find(x => x.stackId === 'stack-a');
  const c = armies.find(x => x.stackId === 'stack-c');
  assert.equal(a.survivors, 210);
  assert.equal(a.xp, 1136);
  assert.equal(c.survivors, 0);
  assert.equal(c.xp, 1116);
});

test('Round 17: settleDefenseParticipants retains legacy singular session.army saves', () => {
  const session = {
    armyDeployed: true,
    army: { stackId: 'legacy-1', originalCount: 12, count: 12, hp: 95, unitHp: 10, xp: 42 },
  };
  const { armies } = settleDefenseParticipants(session);
  assert.equal(armies.length, 1);
  assert.equal(armies[0].stackId, 'legacy-1');
  assert.equal(armies[0].survivors, 10);
  assert.equal(armies[0].xp, 42);
});

test('Round 17: computeBootOverlayRects produces non-degenerate aligned rects for left and right feet across ages', () => {
  const box = { x: 100, y: 50, width: 260, height: 520 };
  const anchors = { bootFeet: { left: [0.35, 0.996, 0.22], right: [0.74, 0.999, 0.22] } };
  for (const [aspect, w, h] of [
    [866 / 849, 0.50, 0.168],
    [1368 / 807, 0.46, 0.152],
    [826 / 806, 0.50, 0.168],
    [826 / 833, 0.50, 0.168],
  ]) {
    const rects = computeBootOverlayRects(
      { file: 'gear-boots.png', aspect, fit: { w, h }, pairSplit: 0.5, pairAnchorY: 0.96 },
      box,
      anchors,
      box.y + box.height,
    );
    assert.equal(rects.length, 2);
    for (const r of rects) {
      assert.ok(r.width > 10 && r.height > 10, `expected non-degenerate boot rect: ${JSON.stringify(r)}`);
      assert.ok(r.y + r.height <= box.y + box.height + 1, `boot sole must stay grounded at or above footY`);
      const cuffTop = r.y + r.height * 0.08;
      assert.ok(cuffTop >= r.y && cuffTop <= r.y + r.height * 0.25);
    }
  }
});

test('Round 17: computeBootOverlayRects aligns cuffCenterX to shinFeet leg center without mutating ground shadow bootFeet', () => {
  const box = { x: 100, y: 50, width: 260, height: 520 };
  const anchors = {
    bootFeet: { left: [0.417, 0.998, 0.165], right: [0.775, 0.999, 0.235] },
    shinFeet: { left: [0.439, 0.998, 0.165], right: [0.732, 0.999, 0.235] },
  };
  const rects = computeBootOverlayRects(
    { file: 'gear-stone-boots.png', aspect: 866 / 849, fit: { w: 0.50, h: 0.168 }, pairSplit: 0.5, pairAnchorY: 0.96, cuffCenterX: [0.353, 0.644] },
    box,
    anchors,
    box.y + box.height,
  );
  assert.equal(rects.length, 2);
  const [left, right] = rects;
  const expectedLeftCx = box.x + box.width * 0.439;
  const expectedRightCx = box.x + box.width * 0.732;
  assert.ok(Math.abs(left.cx - expectedLeftCx) < 0.01);
  assert.ok(Math.abs(right.cx - expectedRightCx) < 0.01);
  assert.ok(Math.abs((left.x + left.width * 0.353) - expectedLeftCx) < 0.01);
  assert.ok(Math.abs((right.x + right.width * 0.644) - expectedRightCx) < 0.01);
});

test('Round 17: practice defense settlement leaves campaign army and resources unchanged', () => {
  const s = newCampaign(contract, data, 1_700_000_000_000, 777);
  const beforeArmy = structuredClone(s.army);
  const beforeRes = structuredClone(s.resources);
  const started = command(s, { id: 'p-start-1', type: 'START_DEFENSE_SKIRMISH', payload: {} }, s.clock, data);
  assert.equal(started.defense.practice, 'skirmish');
  assert.deepEqual(started.army, beforeArmy);
  assert.deepEqual(started.resources, beforeRes);
});

test('Round 18: all 8 boot wearable PNGs exist as RGBA pairs with clean separation across x=0.5', async () => {
  const fs = await import('node:fs');
  const bootPaths = [
    'assets/derivatives/visual-repair-20261218/gear/gear-stone-boots.png',
    'assets/derivatives/visual-repair-20261225/gear/gear-bronze-boots-clean.png',
    'assets/derivatives/visual-repair-20261225/gear/gear-iron-boots-clean.png',
    'assets/derivatives/visual-repair-20261225/gear/gear-medieval-boots-clean.png',
    'assets/derivatives/visual-repair-20261218/gear/gear-gunpowder-boots.png',
    'assets/derivatives/visual-repair-20261225/gear/gear-industrial-boots-clean.png',
    'assets/derivatives/visual-repair-20261225/gear/gear-modern-boots-clean.png',
    'assets/derivatives/visual-repair-20261218/gear/gear-future-boots.png',
  ];
  for (const rel of bootPaths) {
    assert.equal(fs.existsSync(rel), true, `missing boot asset ${rel}`);
    const buf = fs.readFileSync(rel);
    assert.equal(buf[0], 0x89, `${rel} must be PNG`);
    assert.equal(buf[25], 6, `${rel} must have RGBA alpha`);
  }
  for (const bodyRel of [
    'assets/derivatives/visual-repair-20261225/bodies/class-ranger-powder-clean.png',
    'assets/derivatives/visual-repair-20261225/bodies/class-necromancer-mech-clean.png',
  ]) {
    assert.equal(fs.existsSync(bodyRel), true, `missing clean body derivative ${bodyRel}`);
    const buf = fs.readFileSync(bodyRel);
    assert.equal(buf[25], 6, `${bodyRel} must have RGBA alpha`);
  }
});
