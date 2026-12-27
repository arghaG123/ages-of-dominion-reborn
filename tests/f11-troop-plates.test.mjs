import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { attackerPlate, creaturePlate, plateForStack, projectilePlate, towerPlate, troopPlate } from '../src/client/actor.js';

function readPngHeader(filePath) {
  const bytes = fs.readFileSync(filePath);
  assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], `${filePath} must be PNG`);
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
    colorType: bytes[25],
    sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
  };
}

test('F11: all 24 troops, 8 creatures, 32 towers, 40 attackers and 4 projectiles match on-disk PNG IHDR and SHA-256', () => {
  for (let age = 0; age < 8; age++) {
    for (const role of ['melee', 'ranged', 'heavy']) {
      const plate = troopPlate(age, role);
      assert.ok(plate?.file, `missing troop ${age}-${role}`);
      assert.equal(fs.existsSync(plate.file), true, `missing file ${plate.file}`);
      const hdr = readPngHeader(plate.file);
      assert.equal(hdr.width, plate.width, `troop ${age}-${role} width mismatch`);
      assert.equal(hdr.height, plate.height, `troop ${age}-${role} height mismatch`);
      if (plate.sha256) assert.equal(hdr.sha256, plate.sha256, `troop ${age}-${role} sha256 mismatch`);
    }
  }
  for (const type of ['wolf', 'bandit', 'bear', 'harpy', 'golem', 'griffin', 'wyvern', 'drone']) {
    const plate = creaturePlate(type);
    assert.ok(plate?.file, `missing creature ${type}`);
    const hdr = readPngHeader(plate.file);
    assert.equal(hdr.width, plate.width, `creature ${type} width mismatch`);
    assert.equal(hdr.height, plate.height, `creature ${type} height mismatch`);
    if (plate.sha256) assert.equal(hdr.sha256, plate.sha256, `creature ${type} sha256 mismatch`);
  }
  for (let age = 0; age < 8; age++) {
    for (const family of ['arrow', 'splash', 'slow', 'support']) {
      const plate = towerPlate(age, family);
      assert.ok(plate?.file, `missing tower ${age}-${family}`);
      const hdr = readPngHeader(plate.file);
      assert.equal(hdr.width, plate.width, `tower ${age}-${family} width mismatch`);
      assert.equal(hdr.height, plate.height, `tower ${age}-${family} height mismatch`);
      if (plate.sha256) assert.equal(hdr.sha256, plate.sha256, `tower ${age}-${family} sha256 mismatch`);
    }
    for (const role of ['brute', 'runner', 'archer', 'sapper', 'shaman']) {
      const plate = attackerPlate(age, role);
      assert.ok(plate?.file, `missing attacker ${age}-${role}`);
      const hdr = readPngHeader(plate.file);
      assert.equal(hdr.width, plate.width, `attacker ${age}-${role} width mismatch`);
      assert.equal(hdr.height, plate.height, `attacker ${age}-${role} height mismatch`);
      if (plate.sha256) assert.equal(hdr.sha256, plate.sha256, `attacker ${age}-${role} sha256 mismatch`);
    }
  }
  for (const family of ['arrow', 'splash', 'slow', 'support']) {
    const plate = projectilePlate(family);
    assert.ok(plate?.file, `missing projectile ${family}`);
    const hdr = readPngHeader(plate.file);
    assert.equal(hdr.width, plate.width, `projectile ${family} width mismatch`);
    assert.equal(hdr.height, plate.height, `projectile ${family} height mismatch`);
    if (plate.sha256) assert.equal(hdr.sha256, plate.sha256, `projectile ${family} sha256 mismatch`);
  }
});

test('F11: Bronze Charioteer, Siege Knight, Modern Battle Tank and Future Hover Tank bind clean vehicle/mounted plates', () => {
  const chariot = troopPlate(1, 'heavy');
  assert.equal(chariot.file, 'assets/derivatives/actors/v4/troop-bronze-heavy.png');
  assert.equal(chariot.width, 2048);
  assert.equal(chariot.height, 2048);
  assert.equal(chariot.maxVisibleCssPx, 64);
  assert.equal(chariot.pose, 'single');

  const siegeKnight = troopPlate(3, 'heavy');
  assert.equal(siegeKnight.file, 'assets/derivatives/visual-repair-20261221/troops/troop-medieval-heavy.png');
  assert.equal(siegeKnight.width, 1931);
  assert.equal(siegeKnight.height, 1598);
  assert.equal(siegeKnight.maxVisibleCssPx, 64);
  assert.equal(siegeKnight.pose, 'single');

  const tank = troopPlate(6, 'heavy');
  assert.equal(tank.file, 'assets/derivatives/visual-repair-20261221/troops/troop-modern-heavy.png');
  assert.equal(tank.width, 1000);
  assert.equal(tank.height, 570);
  assert.equal(tank.maxVisibleCssPx, 64);
  assert.equal(tank.pose, 'single');
  assert.equal(readPngHeader(tank.file).colorType, 6);

  const hover = troopPlate(7, 'heavy');
  assert.equal(hover.file, 'assets/derivatives/actors/troop-future-heavy.png');
  assert.equal(hover.width, 2048);
  assert.equal(hover.height, 2048);
  assert.equal(hover.maxVisibleCssPx, 64);
  assert.equal(hover.pose, 'single');

  const slinger = troopPlate(0, 'ranged');
  assert.equal(Boolean(slinger.provisional), false);
});

test('F11: plateForStack follows stack.age for inherited older-age stacks', () => {
  const stoneClubman = plateForStack({ kind: 'role', type: 'melee', age: 0, count: 10 });
  const bronzeAxeman = plateForStack({ kind: 'role', type: 'melee', age: 1, count: 10 });
  const bronzeChariot = plateForStack({ kind: 'role', type: 'heavy', age: 1, count: 4 });
  assert.equal(stoneClubman.file, troopPlate(0, 'melee').file);
  assert.notEqual(stoneClubman.file, bronzeAxeman.file);
  assert.equal(bronzeChariot.file, 'assets/derivatives/actors/v4/troop-bronze-heavy.png');
});
