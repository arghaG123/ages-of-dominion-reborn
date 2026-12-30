import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { portraitCard, portraitRejected } from '../src/client/portraits.js';
import heroKitEras from '../src/data/hero-kit-eras-20261017.json' with { type: 'json' };
import { kitEra } from '../src/client/hero-room.js';

test('all V5 portrait cards follow the class body across eight ages and retain the mounted-master rejection', () => {
  let count = 0;
  for (const classId of Object.keys(heroKitEras.classes)) {
    for (let age = 0; age < 8; age++) {
      const era = kitEra(age);
      const card = portraitCard(classId, age);
      const body = heroKitEras.classes[classId][era];
      assert.ok(card, `${classId} age ${age} portrait exists`);
      assert.equal(card.era, era, `${classId} age ${age} portrait era`);
      assert.equal(card.minAge, 0);
      assert.equal(card.width, 320);
      assert.equal(card.height, 320);
      const packageDir = 'hero-hall-v5-20261228';
      assert.equal(card.file, `assets/derivatives/${packageDir}/portraits/port-${classId}-${era}.webp`);
      assert.match(card.file, /hero-hall-v5-20261228\//);
      const hash = crypto.createHash('sha256').update(fs.readFileSync(card.file)).digest('hex');
      assert.equal(hash, card.sha256);
      assert.equal(body.file, `assets/derivatives/${packageDir}/heroes/hero-${classId}-${era}.png`);
      count++;
    }
  }
  assert.equal(count, 64, 'eight classes resolve consistently in each of eight ages');
  assert.equal(portraitCard('knight', 0).era, 'ancient');
  assert.equal(portraitCard('knight', 3).era, 'medieval');
  assert.match(portraitRejected()['knight-mounted-master'], /not a Stone actor/);
});
