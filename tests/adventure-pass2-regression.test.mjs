import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { travelCompass, travelSample } from '../src/client/motion.js';
import { GRASSLANDS_SHRINE_COVER, dioramaShrineOverride } from '../src/client/adventure-presentation.js';
import worlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import regions from '../src/data/adventure-regions.json' with { type: 'json' };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');

const SPRITES = [
  'H-mount-warhorse-se.webp',
  'H-mount-warhorse-ne.webp',
  'H-mount-stag-se.webp',
  'H-mount-stag-ne.webp',
  'H-mount-camel-se.webp',
  'H-mount-camel-ne.webp',
  'H-mount-swamp-strider-se.webp',
  'H-mount-swamp-strider-ne.webp',
  'H-mount-sea-steed-se.webp',
  'H-mount-sea-steed-ne.webp',
  'H-hero-onfoot-se.webp',
  'H-hero-onfoot-ne.webp',
];

test('overhead traveler replaces the SVG mount doodle and uses dy', () => {
  const actor = read('src/client/actor.js');
  const motion = read('src/client/motion.js');
  const main = read('src/client/main.js');
  assert.equal(actor.includes('appendMountBiomeAccent'), false);
  assert.equal(actor.includes('data-mount-accent'), false);
  assert.match(actor, /drawAdventureTraveler/);
  assert.match(motion, /export function travelCompass/);
  assert.equal(travelCompass(2, 2), 'se');
  assert.equal(travelCompass(2, -2), 'ne');
  assert.equal(travelCompass(-2, 2), 'sw');
  assert.equal(travelCompass(-2, -2), 'nw');
  const eastSouth = travelSample([[0, 0], [3, 2]], 0.5).facing;
  const eastNorth = travelSample([[0, 2], [3, 0]], 0.5).facing;
  assert.equal(eastSouth, 'se');
  assert.equal(eastNorth, 'ne');
  assert.notEqual(eastSouth, eastNorth);
  assert.match(main, /data-adventure-facing/);
  assert.match(main, /H-hero-onfoot|drawAdventureTraveler/);
  const step = main.slice(main.indexOf('function stepAdventureMotion'), main.indexOf('function paintLiveWorld'));
  assert.match(step, /fdy/);
  assert.match(step, /data-adventure-facing/);
});

test('painted mount and on-foot files exist for both overhead directions', () => {
  for (const name of SPRITES) {
    const file = path.join(root, 'assets/derivatives/adventure-diorama-20261208', name);
    assert.equal(fs.existsSync(file), true, name);
    assert.ok(fs.statSync(file).size > 0 && fs.statSync(file).size <= 200 * 1024, name);
  }
});

test('known illegal hero cells are no longer the spawn and are not called open ground', () => {
  const bad = {
    tundra: [7, 5],
    underworld: [4, 5],
    archipelago: [7, 5],
  };
  for (const [id, cell] of Object.entries(bad)) {
    const world = worlds.find(entry => entry.id === id);
    const region = regions.find(entry => entry.id === id);
    const hero = world.geometry.anchors.hero.map(value => Math.floor(value));
    assert.notDeepEqual(hero, cell, id);
    assert.notDeepEqual(region.entrance, cell, id + ' entrance');
    const masks = world.geometry.terrainMasks || {};
    const listed = (kind) => (masks[kind] || []).some(item => item[0] === cell[0] && item[1] === cell[1]);
    const illegal = listed('roof') || listed('water') || listed('cliff') || listed('painted');
    assert.equal(illegal, true, `${id} ${cell.join(',')} still has no illegal-ground mask`);
    assert.equal(listed('road'), false);
  }
  const astral = worlds.find(entry => entry.id === 'astral-peaks');
  assert.notDeepEqual(astral.geometry.anchors.hero.map(value => Math.floor(value)), [5, 5]);
  assert.notDeepEqual(astral.geometry.anchors.stone.map(value => Math.floor(value)), [9, 8]);
  const jade = worlds.find(entry => entry.id === 'jade-karst');
  assert.notDeepEqual(jade.geometry.anchors.hero.map(value => Math.floor(value)), [7, 5]);
  assert.notDeepEqual(jade.geometry.anchors.stone.map(value => Math.floor(value)), [13, 8]);
  const arch = worlds.find(entry => entry.id === 'archipelago');
  const archRegion = regions.find(entry => entry.id === 'archipelago');
  assert.deepEqual(arch.geometry.anchors.hero, [7.5, 4.5]);
  assert.deepEqual(archRegion.entrance, [7, 4]);
  assert.ok((arch.geometry.terrainMasks.water || []).some(([x, y]) => x === 10 && y === 4), 'archipelago [10,4] is masked as water');
  assert.ok((arch.geometry.blocked || []).some(([x, y]) => x === 10 && y === 4), 'archipelago [10,4] is blocked');
});

test('shrine aura is not the harsh mint oval', () => {
  const main = read('src/client/main.js');
  assert.equal(main.includes('#5eead4'), false);
  assert.equal(main.includes('#7ef9d4'), false);
  assert.match(main, /adventure-shrine-aura/);
  assert.match(main, /data-painted-cover': 'grasslands-shrine-circle'/);
});

test('destination site cards are deferred while travelMotion is active and render upon arrival', () => {
  const main = read('src/client/main.js');
  const cardsFn = main.slice(main.indexOf('function paintAdventureMapCards'), main.indexOf('function paintAdventureSiteLayer') > main.indexOf('function paintAdventureMapCards') ? main.indexOf('function paintAdventureSiteLayer') : main.indexOf('const classChoiceOpen'));
  assert.match(cardsFn, /\.adventure-edge-card[\s\S]*?\.remove\(\)[\s\S]*?if\s*\(travelMotion\)\s*return;/);
  const settleFn = main.slice(main.indexOf('function settleFinishedAdventureTravel'), main.indexOf('function minimapCameraCenter'));
  assert.match(settleFn, /travelMotion\s*=\s*null;/);
  assert.match(settleFn, /paintAdventureAfterTravel/);
  const stepFn = main.slice(main.indexOf('function stepAdventureMotion'), main.indexOf('function paintLiveWorld'));
  assert.match(stepFn, /travelMotion\s*=\s*null;[\s\S]*?paintAdventureAfterTravel/);
});

test('polished shrine assets and exit label styling are wired cleanly', () => {
  const polish = read('src/client/polish.css');
  assert.match(polish, /#app\[data-view="adventure"\]\s+#labels\s+span[\s\S]*?max-width:\s*min\(280px,\s*42vw\)/);
  assert.equal(GRASSLANDS_SHRINE_COVER.endsWith('grasslands-shrine-ground-v2.webp'), true);
  const h03 = dioramaShrineOverride('H03-haunted-marsh-kno');
  assert.ok(h03 && h03.file.endsWith('H03-haunted-marsh-kno.webp'));
  for (const name of ['grasslands-shrine-ground-v2.webp', 'H03-haunted-marsh-kno.webp', 'H12-sunken-jungle-spell.webp']) {
    const file = path.join(root, 'assets/derivatives/adventure-diorama-20261208', name);
    assert.equal(fs.existsSync(file), true, name);
    assert.ok(fs.statSync(file).size > 0 && fs.statSync(file).size <= 200 * 1024, name);
  }
});
