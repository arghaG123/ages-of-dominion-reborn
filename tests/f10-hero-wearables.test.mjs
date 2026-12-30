import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import heroBodies from '../src/data/hero-bodies-20261011.json' with { type: 'json' };
import { isWearLayerSupported } from '../src/client/actor.js';
import { drawHeroRoom, heroBody, wornGearArt, wornMarks, wornWeaponArt } from '../src/client/hero-room.js';

function makeElement() {
  return function element(name, attributes = {}) {
    const node = {
      name,
      attributes: { ...attributes },
      children: [],
      append(...kids) { this.children.push(...kids); },
      setAttribute(k, v) { this.attributes[k] = String(v); },
      getAttribute(k) { return this.attributes[k] ?? null; },
    };
    return node;
  };
}

function collect(node, pred, out = []) {
  if (pred(node)) out.push(node);
  for (const c of node.children || []) collect(c, pred, out);
  return out;
}

test('F10: all 8 classes x 8 ages x 6 gear slots resolve to existing native-alpha wearable layers', () => {
  const classes = Object.keys(heroBodies.bodies);
  assert.equal(classes.length, 8);
  const seenFiles = new Set();
  for (const classId of classes) {
    const base = heroBodies.bodies[classId];
    assert.ok(base.joints, `${classId} must declare joints`);
    for (const j of ['head', 'hand', 'offhand', 'torso', 'boots', 'accessory']) {
      assert.equal(Array.isArray(base.joints[j]) && base.joints[j].length === 2, true, `${classId}.joints.${j}`);
    }
    for (let age = 0; age < 8; age++) {
      for (const slot of ['helm', 'weapon', 'offhand', 'armor', 'boots', 'accessory']) {
        const layer = wornGearArt({ kind: 'gear', slot, age }, classId);
        assert.ok(layer, `${classId} age ${age} ${slot} missing wearLayer`);
        assert.equal(isWearLayerSupported(slot, layer), true, `${classId} age ${age} ${slot} unsupported`);
        assert.equal(fs.existsSync(layer.file), true, `missing file ${layer.file}`);
        const png = fs.readFileSync(layer.file);
        assert.equal(png[25], 6, `${layer.file} must have RGBA alpha`);
        seenFiles.add(layer.file);
      }
      assert.ok(wornWeaponArt({ kind: 'gear', slot: 'weapon', age }, classId));
    }
  }
  assert.ok(seenFiles.size >= 48);
});

test('F10: equipped gear stays socket-only on every V5 standing hero across all kit eras', () => {
  const element = makeElement();
  const slots = ['helm', 'weapon', 'offhand', 'armor', 'boots', 'accessory'];
  for (const classId of Object.keys(heroBodies.bodies)) {
    for (const age of [0, 3, 4, 7]) {
      const world = element('svg');
      const state = {
        age,
        hero: { class: classId, equip: Object.fromEntries(slots.map(slot => [slot, { id: `${age}-${slot}`, kind: 'gear', slot, age }])) },
      };
      const stage = drawHeroRoom(world, element, { state, cssScale: 1, portraitCard: () => null, pendingPortrait: () => null });
      const group = collect(world, node => node.name === 'g' && node.attributes['data-actor'] === classId)[0];
      assert.ok(group, `${classId} age ${age} renders a standing plate`);
      assert.equal(group.attributes['data-hall-era'], ['ancient', 'ancient', 'ancient', 'medieval', 'powder', 'powder', 'mech', 'mech'][age]);
      const bodyImage = collect(group, node => node.name === 'image' && node.attributes['data-body'])[0];
      assert.ok(bodyImage);
      assert.equal(bodyImage.attributes.mask, undefined);
      assert.equal(collect(group, node => node.name === 'mask').length, 0);
      assert.equal(collect(group, node => node.attributes['data-worn-slot']).length, 0);
      assert.equal(collect(group, node => node.attributes['data-slot-layer']).length, 0);
      assert.equal(collect(group, node => node.attributes['data-boot-overlay']).length, 0);
      assert.equal(group.attributes['data-prop-replaced'], undefined);
      const footY = Number(bodyImage.attributes.y) + Number(bodyImage.attributes.height) * heroBody(classId, age).foot[1];
      assert.ok(Math.abs(footY - stage.ground.y) < 0.1);
      for (const mark of wornMarks(state).filter(item => item.worn)) {
        assert.equal(mark.appearance, 'socket-only');
        assert.equal(mark.appearanceFile, '');
      }
    }
  }
});
