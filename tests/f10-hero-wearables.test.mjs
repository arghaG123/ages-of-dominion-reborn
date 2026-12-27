import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import heroBodies from '../src/data/hero-bodies-20261011.json' with { type: 'json' };
import { isWearLayerSupported } from '../src/client/actor.js';
import { bodyJoints, drawHeroRoom, heroBody, wornGearArt, wornMarks, wornWeaponArt } from '../src/client/hero-room.js';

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

test('F10: Mage equipping Master Flint Club and Crude Bone Circlet masks staff, anchors to head/hand joints, and never clips below feet', () => {
  const element = makeElement();
  const world = element('svg');
  const state = {
    age: 0,
    hero: {
      class: 'mage',
      equip: {
        helm: { id: 'crude-bone-circlet', kind: 'gear', slot: 'helm', age: 0, quality: 0 },
        weapon: { id: 'master-flint-club', kind: 'gear', slot: 'weapon', age: 0, quality: 3 },
      },
    },
  };
  const stage = drawHeroRoom(world, element, {
    state,
    cssScale: 1,
    portraitCard: () => null,
    pendingPortrait: () => null,
  });

  const heroGroup = collect(world, n => n.name === 'g' && n.attributes['data-actor'] === 'mage')[0];
  assert.ok(heroGroup);
  assert.equal(heroGroup.attributes['data-prop-replaced'], 'weapon');
  const masks = collect(heroGroup, n => n.name === 'mask');
  assert.equal(masks.length, 1, 'Mage staff mask must be applied');

  const bodyImg = collect(heroGroup, n => n.name === 'image' && n.attributes['data-body'])[0];
  assert.match(bodyImg.attributes.mask || '', /^url\(#/);
  const body = heroBody('mage', 0);
  const footY = Number(bodyImg.attributes.y) + Number(bodyImg.attributes.height) * body.foot[1];
  assert.ok(Math.abs(footY - stage.ground.y) < 0.1);

  const slots = Object.fromEntries(
    collect(heroGroup, n => n.attributes['data-worn-slot']).map(n => [n.attributes['data-worn-slot'], n]),
  );
  assert.equal(slots.weapon.attributes['data-worn-appearance'], 'attached-asset');
  assert.equal(slots.helm.attributes['data-worn-appearance'], 'attached-asset');
  assert.equal(slots.armor.attributes['data-worn-appearance'], 'empty');

  const joints = bodyJoints(body, 'mage');
  const helmLayer = collect(slots.helm, n => n.attributes['data-slot-layer'] === 'helm')[0];
  assert.equal(helmLayer.attributes['data-anchor'], joints.helm.join(','));
  assert.ok(joints.helm[1] <= 0.045, 'Mage brow/crown anchor sits above eye line');
  const helmImg = collect(helmLayer, n => n.name === 'image')[0];
  const helmCy = Number(helmLayer.attributes.transform.match(/translate\([^ ]+ ([^)]+)\)/)[1]);
  const helmBottom = helmCy + Number(helmImg.attributes.y) + Number(helmImg.attributes.height);
  const mageEyeY = Number(bodyImg.attributes.y) + Number(bodyImg.attributes.height) * 0.062;
  assert.ok(helmBottom <= mageEyeY, `Stone circlet (${helmBottom}) must sit above eyes (${mageEyeY})`);
  const weaponLayer = collect(slots.weapon, n => n.attributes['data-slot-layer'] === 'weapon')[0];
  assert.equal(weaponLayer.attributes['data-anchor'], joints.weapon.join(','));

  // Z-order: boots/armor before helm/accessory before offhand/weapon
  const wornChildren = heroGroup.children.filter(c => c.attributes?.['data-worn-slot']).map(c => c.attributes['data-worn-slot']);
  assert.deepEqual(wornChildren, ['boots', 'armor', 'helm', 'accessory', 'offhand', 'weapon']);

  // Verify no worn image extends below footY across full equipment on all classes
  for (const classId of Object.keys(heroBodies.bodies)) {
    for (const age of [0, 3, 4, 7]) {
      const fullWorld = element('svg');
      const fullState = {
        age,
        hero: {
          class: classId,
          equip: {
            helm: { id: 'h', kind: 'gear', slot: 'helm', age: 0 },
            weapon: { id: 'w', kind: 'gear', slot: 'weapon', age: 0 },
            offhand: { id: 'o', kind: 'gear', slot: 'offhand', age },
            armor: { id: 'a', kind: 'gear', slot: 'armor', age },
            boots: { id: 'b', kind: 'gear', slot: 'boots', age },
            accessory: { id: 'x', kind: 'gear', slot: 'accessory', age },
          },
        },
      };
      drawHeroRoom(fullWorld, element, {
        state: fullState,
        cssScale: 1,
        portraitCard: () => null,
        pendingPortrait: () => null,
      });
      const fg = collect(fullWorld, n => n.name === 'g' && n.attributes['data-actor'] === classId)[0];
      const bImg = collect(fg, n => n.name === 'image' && n.attributes['data-body'])[0];
      const bSpec = heroBody(classId, age);
      const maxFootY = Number(bImg.attributes.y) + Number(bImg.attributes.height) * bSpec.foot[1];
      const bootOverlays = collect(fg, n => n.attributes['data-boot-overlay']);
      assert.deepEqual(bootOverlays.map(n => n.attributes['data-boot-overlay']), ['left', 'right'], `${classId} age ${age} must render split left/right boots`);
      for (const bootSvg of bootOverlays) {
        const bot = Number(bootSvg.attributes.y) + Number(bootSvg.attributes.height);
        assert.ok(bot <= maxFootY + 0.01, `${classId} age ${age} boot ${bootSvg.attributes['data-boot-overlay']} extended below foot (${bot} > ${maxFootY})`);
      }
      if (['mage', 'warlock', 'necromancer'].includes(classId) || (classId === 'ranger' && age !== 7)) {
        assert.equal(fg.attributes['data-prop-replaced'], 'weapon', `${classId} age ${age} masks default weapon prop`);
      } else if (classId === 'healer') {
        const expected = age === 4 ? 'weapon' : 'weapon,offhand';
        assert.equal(fg.attributes['data-prop-replaced'], expected, `${classId} age ${age} masks default staff/offhand`);
      }
      const parseBounds = (node) => {
        if (node.name === 'polygon') {
          const pts = String(node.attributes.points || '').trim().split(/\s+/).map(p => p.split(',').map(Number));
          const xs = pts.map(p => p[0]);
          const ys = pts.map(p => p[1]);
          return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
        }
        const x0 = Number(node.attributes.x);
        const y0 = Number(node.attributes.y);
        return { x0, x1: x0 + Number(node.attributes.width), y0, y1: y0 + Number(node.attributes.height) };
      };
      const leftBootMask = collect(fg, n => (n.name === 'polygon' || n.name === 'rect') && n.attributes['data-boot-mask'] === 'left')[0];
      const rightBootMask = collect(fg, n => (n.name === 'polygon' || n.name === 'rect') && n.attributes['data-boot-mask'] === 'right')[0];
      assert.ok(leftBootMask && rightBootMask, `${classId} age ${age} emits left/right boot masks`);
      const lb = parseBounds(leftBootMask);
      const rb = parseBounds(rightBootMask);
      assert.ok(lb.x1 < rb.x0, `${classId} age ${age} boot masks must stay separated (${lb.x1} < ${rb.x0})`);
      assert.ok(lb.y1 >= maxFootY, `${classId} age ${age} left boot mask covers heel bottom`);
      assert.ok(rb.y1 >= maxFootY, `${classId} age ${age} right boot mask covers heel bottom`);
      for (const layerNode of collect(fg, n => n.attributes['data-slot-layer'])) {
        const m = layerNode.attributes.transform.match(/translate\(([^ ]+) ([^)]+)\) rotate\(([^)]+)\)/);
        assert.ok(m);
        const cy = Number(m[2]);
        const rot = (Number(m[3]) * Math.PI) / 180;
        const img = collect(layerNode, n => n.name === 'image')[0];
        const x0 = Number(img.attributes.x);
        const y0 = Number(img.attributes.y);
        const x1 = x0 + Number(img.attributes.width);
        const y1 = y0 + Number(img.attributes.height);
        const bot = Math.max(
          cy + x0 * Math.sin(rot) + y0 * Math.cos(rot),
          cy + x1 * Math.sin(rot) + y0 * Math.cos(rot),
          cy + x0 * Math.sin(rot) + y1 * Math.cos(rot),
          cy + x1 * Math.sin(rot) + y1 * Math.cos(rot),
        );
        assert.ok(bot <= maxFootY + 0.01, `${classId} age ${age} ${layerNode.attributes['data-slot-layer']} extended below foot (${bot} > ${maxFootY})`);
      }
      // Check inherited older-age weapon/helm retain age 0 files even in age 7
      const marks = wornMarks(fullState);
      assert.equal(marks.find(k => k.slot === 'weapon').appearanceFile, 'assets/derivatives/worn-gear-20261018/flint-club-stone.png');
      assert.equal(marks.find(k => k.slot === 'helm').appearanceFile, 'assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-stone-helm.png');
    }
  }
});

test('F10: Bronze Ranger bow weaponMask and Future Healer herb-basket offhandMask + boot heel coverage', () => {
  const element = makeElement();

  // Bronze Ranger (class-ranger-ancient-v2): equipping a weapon masks protruding bow limbs
  const rangerWorld = element('svg');
  drawHeroRoom(rangerWorld, element, {
    state: {
      age: 1,
      hero: {
        class: 'ranger',
        equip: { weapon: { id: 'w1', kind: 'gear', slot: 'weapon', age: 1 } },
      },
    },
    cssScale: 1,
    portraitCard: () => null,
    pendingPortrait: () => null,
  });
  const rangerGroup = collect(rangerWorld, n => n.name === 'g' && n.attributes['data-actor'] === 'ranger')[0];
  const rangerBody = collect(rangerGroup, n => n.name === 'image' && n.attributes['data-body'] === 'class-ranger-ancient-v2')[0];
  assert.ok(rangerBody);
  assert.equal(rangerGroup.attributes['data-prop-replaced'], 'weapon');
  assert.equal(rangerBody.attributes.href, 'assets/derivatives/visual-repair-20261221/bodies/class-ranger-ancient-v2-nobow.png', 'Bronze Ranger uses clean bow-free derivative instead of cutting a hole across torso');

  // Future Healer (class-healer-mech): offhand-only equips offhandMask; full boots cover right heel cleanly
  const healerWorld = element('svg');
  drawHeroRoom(healerWorld, element, {
    state: {
      age: 7,
      hero: {
        class: 'healer',
        equip: {
          offhand: { id: 'o7', kind: 'gear', slot: 'offhand', age: 7 },
          boots: { id: 'b7', kind: 'gear', slot: 'boots', age: 7 },
        },
      },
    },
    cssScale: 1,
    portraitCard: () => null,
    pendingPortrait: () => null,
  });
  const healerGroup = collect(healerWorld, n => n.name === 'g' && n.attributes['data-actor'] === 'healer')[0];
  const healerBody = collect(healerGroup, n => n.name === 'image' && n.attributes['data-body'] === 'class-healer-mech')[0];
  assert.ok(healerBody);
  assert.equal(healerGroup.attributes['data-prop-replaced'], 'offhand');
  assert.equal(healerBody.attributes.href, 'assets/derivatives/visual-repair-20261221/bodies/class-healer-mech-nooffhand.png', 'Future Healer uses clean basket-free derivative instead of slicing through basket and leaves');
  const healerRightMask = collect(healerGroup, n => (n.name === 'polygon' || n.name === 'rect') && n.attributes['data-boot-mask'] === 'right')[0];
  assert.ok(healerRightMask, 'Future Healer right boot mask exists');
  const hPts = String(healerRightMask.attributes.points || '').trim().split(/\s+/).map(p => Number(p.split(',')[0]));
  const hWidth = healerRightMask.name === 'polygon' ? Math.max(...hPts) - Math.min(...hPts) : Number(healerRightMask.attributes.width);
  assert.ok(hWidth >= Number(healerBody.attributes.width) * 0.195, 'Future Healer right boot mask covers full heel width');
});
