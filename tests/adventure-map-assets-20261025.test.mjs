import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import manifest from '../assets/derivatives/adventure-map-objects-20261025/manifest.json' with { type: 'json' };
import { bindAdventureManifest, readyAdventureAsset } from '../src/client/adventure-presentation.js';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
bindAdventureManifest(manifest);

const required = [
  'R01-food', 'R02-wood', 'R03-stone', 'R04-gold', 'P01-chest',
  'E01-wolf', 'E02-bandit', 'E03-bear', 'E04-harpy', 'E05-golem', 'E06-griffin', 'E07-wyvern', 'E08-drone',
  'H01-grasslands-skill', 'H02-tundra-spell', 'H03-haunted-marsh-kno', 'H04-desert-volcano-xp',
  'H05-underworld-spell', 'H06-feywild-skill', 'H07-archipelago-kno', 'H08-mesa-savanna-xp',
  'H09-astral-peaks-spell', 'H10-blood-moon-kno', 'H11-jade-karst-skill', 'H12-sunken-jungle-spell',
  'X01-temperate', 'X02-frozen', 'X03-cavern', 'X04-overgrown', 'X05-sunstone',
];

test('every required Adventure object is a READY file the painter can load', () => {
  assert.equal(manifest.filter(row => row.id === 'P02-item').length, 0);
  for (const id of required) {
    const row = manifest.find(item => item.id === id);
    assert.equal(row?.status, 'READY', id);
    assert.equal(row.matteCheck, 'PASS', id);
    const bytes = fs.readFileSync(path.join(root, row.file));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), row.sha256, id);
    assert.equal(bytes.toString('ascii', 1, 4), 'PNG');
    assert.ok(row.anchor[0] >= 0 && row.anchor[0] < row.width);
    assert.ok(row.anchor[1] >= 0 && row.anchor[1] < row.height);
    assert.equal(readyAdventureAsset(id)?.file, row.file);
  }
  const notes = JSON.parse(fs.readFileSync(path.join(root, 'qa/adventure-map-art-20261025/world-notes.json'), 'utf8'));
  assert.equal(notes.worlds.length, 12);
  assert.ok(notes.worlds.every(world => world.clarity === 'PASS' || world.clarity === 'FAIL'));
});
