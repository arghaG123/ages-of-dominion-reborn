import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import heroBodies from '../src/data/hero-bodies-20261011.json' with { type: 'json' };
import heroKitEras from '../src/data/hero-kit-eras-20261017.json' with { type: 'json' };
import heroHalls from '../src/data/hero-halls-20261228.json' with { type: 'json' };
import { bodyMatchesKit, drawHeroRoom, fitBody, heroBody, heroHallBackdrop, kitEra, selectGearIcon } from '../src/client/hero-room.js';

function webpDimensions(bytes) {
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', 'WebP RIFF container');
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', 'WebP signature');
  assert.equal(bytes.toString('ascii', 12, 16), 'VP8 ', 'lossy VP8 image chunk');
  assert.deepEqual([...bytes.subarray(23, 26)], [0x9d, 0x01, 0x2a], 'VP8 frame start code');
  return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
}

test('hero halls catalog covers all four eras with pinned files and frozen dais geometry', () => {
  assert.equal(heroHalls.version, 'hero-halls-v5-20261228');
  assert.deepEqual(heroHalls.stage, [1376, 768]);
  assert.deepEqual(heroHalls.daisCenter, [688, 582]);
  assert.equal(heroHalls.panelOffsetX, -218);
  assert.equal(heroHalls.panelDaisX, 470);
  assert.equal(heroHalls.inventoryOffsetX, -312);
  assert.equal(heroHalls.inventoryDaisX, 376);
  assert.deepEqual(Object.keys(heroHalls.eras), ['ancient', 'medieval', 'powder', 'mech']);
  for (const [era, hall] of Object.entries(heroHalls.eras)) {
    assert.equal(hall.width, 1376, `${era} hall width`);
    assert.equal(hall.height, 768, `${era} hall height`);
    assert.ok(fs.existsSync(hall.file), `${era} hall file exists`);
    const bytes = fs.readFileSync(hall.file);
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), hall.sha256, `${era} hall SHA`);
    assert.deepEqual(webpDimensions(bytes), [1376, 768], `${era} hall decodes to catalog dimensions`);
  }
  assert.deepEqual([0, 3, 4, 6].map(age => heroHallBackdrop(age).backgroundOffsetY), [0, 0, 0, 0]);
});

test('Ancient compass registration uses the full-bleed plate and keeps the hero foot on the common target', () => {
  const makeNode = (name, attributes = {}) => ({
    name,
    attributes: { ...attributes },
    children: [],
    setAttribute(key, value) { this.attributes[key] = value; },
    append(child) { this.children.push(child); },
  });
  const world = makeNode('svg');
  const state = { age: 0, hero: { class: 'knight', equip: {} } };
  const stage = drawHeroRoom(world, makeNode, { state, cssScale: 1, portraitCard: () => null, pendingPortrait: () => null, panelOpen: false, inventoryMode: false });
  const backdrop = world.children.find(node => node.attributes['data-hall-backdrop'] === 'ancient');
  const bodyGroup = world.children.find(node => node.attributes['data-actor'] === 'knight');
  const body = bodyGroup?.children.find(node => node.attributes['data-body']);
  assert.equal(backdrop?.attributes.y, 0);
  assert.equal(backdrop?.attributes.width, 1376);
  assert.equal(backdrop?.attributes.height, 768);
  assert.equal(stage.figure.y, 582);
  assert.ok(body);
  assert.ok(Math.abs(Number(body.attributes.y) + Number(body.attributes.height) * heroBody('knight', 0).foot[1] - 582) < 0.001);
});

test('Hero Hall V5 body contract: eight Medieval bases and all 32 era plates share the pinned ground', () => {
  const ids = Object.keys(heroBodies.bodies);
  assert.equal(ids.length, 8);
  assert.ok(heroBodies.bodies.healer, 'Healer standing body must be present');
  for (const [id, body] of Object.entries(heroBodies.bodies)) {
    assert.ok(fs.existsSync(body.file), `${id} body file missing: ${body.file}`);
    const sha = crypto.createHash('sha256').update(fs.readFileSync(body.file)).digest('hex');
    assert.equal(sha, body.sha256, `${id} body bytes changed`);
    assert.equal(body.articulation, 'NOT_APPLICABLE');
    assert.equal(body.cropROIConvention, 'half-open-xyxy');
    assert.ok(body.cropROI[2] > body.cropROI[0] && body.cropROI[3] > body.cropROI[1]);
    assert.equal(body.notRig, true);
    assert.equal(body.height, 816);
    assert.deepEqual(body.foot, [0.5, 0.931373]);
    assert.equal(body.status, 'COMPLETE_BODY_CANDIDATE');
    assert.equal(body.matteRepair.staffExtendedBelowBoots, 0);
    if (id === 'healer') assert.equal(body.assembly.method, 'complete-body-extraction');
  }

  for (const [id, eras] of Object.entries(heroKitEras.classes)) {
    for (const [era, variant] of Object.entries(eras)) {
      assert.equal(variant.height, 816, `${id}/${era} height`);
      assert.deepEqual(variant.foot, [0.5, 0.931373], `${id}/${era} foot anchor`);
      assert.equal(variant.propPixelsBelowBoots, 0, `${id}/${era} prop pixels below boots`);
      assert.equal(variant.staffExtendedBelowBoots, 0, `${id}/${era} staff below boots`);
      assert.ok(fs.existsSync(variant.file), `${id}/${era} file exists`);
      assert.equal(crypto.createHash('sha256').update(fs.readFileSync(variant.file)).digest('hex'), variant.sha256);
    }
  }
});

test('fitBody rests the feet on the floor line and honours the 600 CSS cap', () => {
  const knight = heroBody('knight');
  const box = fitBody(knight, 688, 700, 560, 1);
  assert.ok(Math.abs(box.y + box.height * knight.foot[1] - 700) < 0.001, 'feet must land on footY');
  assert.ok(box.height <= 560 && box.height > 500);
  const capped = fitBody(knight, 688, 700, 560, 2);
  assert.ok(capped.cssHeight <= 600, `CSS height ${capped.cssHeight} exceeds the contract cap`);
  assert.equal(fitBody(null, 0, 0, 100, 1), null);
});

test('kitEra maps the eight ages onto the four MASTER-PLAN kit eras', () => {
  assert.deepEqual([0, 3, 4, 7].map(kitEra), ['ancient', 'medieval', 'powder', 'mech']);
  assert.equal(kitEra(99), 'ancient');
});

test('all eight ages resolve the correct V5 class body era with a common foot anchor', () => {
  for (let age = 0; age < 8; age++) {
    const expectedEra = kitEra(age);
    for (const classId of Object.keys(heroKitEras.classes)) {
      const body = heroBody(classId, age);
      assert.equal(body.depictedKitEra, expectedEra, `${classId} age ${age} era`);
      assert.equal(body.height, 816);
      assert.deepEqual(body.foot, [0.5, 0.931373]);
      assert.equal(body.file, heroKitEras.classes[classId][expectedEra].file);
    }
  }
});

test('the reviewed steel knight is not worn Stone gear, and icons follow the item age', () => {
  const knight = heroBody('knight');
  assert.equal(knight.depictedKitEra, 'medieval');
  assert.equal(bodyMatchesKit(knight, 0), false);
  assert.equal(bodyMatchesKit(knight, 3), true);
  assert.equal(bodyMatchesKit(heroBody('ranger', 0), 0), true);
  const icons = [
    { id: 'stone', slot: 'weapon', age: 0 },
    { id: 'bronze', slot: 'weapon', age: 1 },
  ];
  assert.equal(selectGearIcon(icons, 'weapon', { kind: 'gear', slot: 'weapon', age: 0, quality: 0 }).id, 'stone');
  assert.equal(selectGearIcon(icons, 'weapon', { kind: 'gear', slot: 'weapon', age: 1, quality: 0 }).id, 'bronze');
  assert.equal(selectGearIcon(icons, 'weapon', null), null);
  assert.equal(selectGearIcon(icons, 'accessory', { kind: 'artifact', age: 0 }), null);
});
