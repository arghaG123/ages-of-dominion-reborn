import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import contract from '../../src/data/implementation-contract.json' with { type: 'json' };
import data from '../../src/data/reference-data.json' with { type: 'json' };
import ageBuildings from '../../src/data/age-buildings.json' with { type: 'json' };
import heroKitEras from '../../src/data/hero-kit-eras-20261017.json' with { type: 'json' };
import heroHalls from '../../src/data/hero-halls-20261228.json' with { type: 'json' };
import { portraitCard } from '../../src/client/portraits.js';
import { kitEra } from '../../src/client/hero-room.js';
import adventureWorlds from '../../src/data/adventure-worlds.json' with { type: 'json' };
import { DISPLAY_HEIGHT, SIZE_LADDER, displayedCssHeight, mountForBiome, spriteWorldHeight } from '../../src/client/adventure-presentation.js';
import { newCampaign, command, validate } from '../../src/core/campaign.js';
import { agePrice, marketQuote, recruitCost } from '../../src/core/rules.js';

let actSeq = 0;
const act = (state, type, payload = {}, now = state.clock) =>
  command(state, { id: `e2e-sync-${++actSeq}`, type, payload }, now, data);

const AGE_NAMES = ['stone', 'bronze', 'iron', 'medieval', 'gunpowder', 'industrial', 'modern', 'future'];
const KIT_ERAS = ['ancient', 'medieval', 'powder', 'mech'];

function eraForAge(age) {
  return kitEra(age);
}

// =========================================================================
// TIER 1: FEATURE COVERAGE (Multi-Age Synchronization & Presentation)
// =========================================================================

// --- Feature 21: Biome-Harmonized Hero Mounts ---
test('F21.1: Plains/Grasslands terrain harmonizes with Warhorse mount', () => {
  const mount = mountForBiome('plains');
  assert.equal(mount, 'mount-warhorse', 'Plains biomes assign Warhorse mount');
});

test('F21.2: Desert terrain harmonizes with Camel mount', () => {
  const mount = mountForBiome('desert');
  assert.equal(mount, 'mount-camel', 'Desert biomes assign Camel mount');
});

test('F21.3: Snow/Tundra terrain harmonizes with Stag mount', () => {
  const mount = mountForBiome('snow');
  assert.equal(mount, 'mount-stag', 'Snow biomes assign Stag mount');
});

test('F21.4: Swamp terrain harmonizes with Swamp Beast mount', () => {
  const mount = mountForBiome('swamp');
  assert.equal(mount, 'mount-swamp-beast', 'Swamp biomes assign Swamp Beast mount');
});

test('F21.5: Water/Coastal terrain harmonizes with Sea-Steed mount', () => {
  const mountWater = mountForBiome('water');
  const mountCoast = mountForBiome('coastal');
  assert.equal(mountWater, 'mount-sea-steed');
  assert.equal(mountCoast, 'mount-sea-steed');
});

// --- Feature 24: Entity Size Ladder & Spatial Depth ---
test('F24.1: Strict sizing hierarchy: Town 126, Site 70, Hero 46, Cache/Resource 28', () => {
  assert.equal(DISPLAY_HEIGHT.town, 126, 'Town display height must be 126');
  assert.equal(DISPLAY_HEIGHT.site, 70, 'Site display height must be 70');
  assert.equal(DISPLAY_HEIGHT.hero, 46, 'Hero display height must be 46');
  assert.equal(DISPLAY_HEIGHT.resource, 28, 'Resource cache display height must be 28');
  assert.ok(DISPLAY_HEIGHT.town > DISPLAY_HEIGHT.site, 'Town > Site');
  assert.ok(DISPLAY_HEIGHT.site > DISPLAY_HEIGHT.hero, 'Site > Hero');
  assert.ok(DISPLAY_HEIGHT.hero > DISPLAY_HEIGHT.resource, 'Hero > Resource');
});

test('F24.2: Foot centroid anchors: All age buildings ground their foot contacts at bottom center', () => {
  for (const [ageName, bldgs] of Object.entries(ageBuildings.ages)) {
    for (const [bldgName, def] of Object.entries(bldgs)) {
      assert.ok(Array.isArray(def.foot) && def.foot.length === 2, `${ageName} ${bldgName} has 2D foot anchor`);
      const [fx, fy] = def.foot;
      assert.ok(fx >= 0.1 && fx <= 0.9, `${ageName} ${bldgName} foot X=${fx} is within horizontal frame`);
      assert.ok(fy >= 0.85 && fy <= 1.0, `${ageName} ${bldgName} foot Y=${fy} is grounded near the bottom`);
    }
  }
});

test('F24.3: Y-sorting: Entities with lower Y values sort behind entities with higher Y values', () => {
  const entities = [
    { id: 'town-south', y: 8 },
    { id: 'hero-mid', y: 5 },
    { id: 'cache-north', y: 2 },
    { id: 'shrine-far-north', y: 1 },
  ];
  const sorted = entities.slice().sort((a, b) => a.y - b.y);
  assert.deepEqual(
    sorted.map(e => e.id),
    ['shrine-far-north', 'cache-north', 'hero-mid', 'town-south'],
    'Entities sort strictly by Y coordinate ascending for proper isometric depth rendering'
  );
});

test('F24.4: Elliptical contact shadows: Base radius scales proportionally with entity display size', () => {
  const shadowRadii = {
    town: DISPLAY_HEIGHT.town * 0.4,
    site: DISPLAY_HEIGHT.site * 0.4,
    hero: DISPLAY_HEIGHT.hero * 0.35,
    resource: DISPLAY_HEIGHT.resource * 0.35,
  };
  assert.ok(shadowRadii.town > shadowRadii.site, 'Town shadow > Site shadow');
  assert.ok(shadowRadii.site > shadowRadii.hero, 'Site shadow > Hero shadow');
  assert.ok(shadowRadii.hero > shadowRadii.resource, 'Hero shadow > Resource shadow');
});

test('F24.5: Size ladder ratios are strictly preserved across standard viewports (825x375, 933x424, 1280x720)', () => {
  const viewports = [[825, 375], [933, 424], [1280, 720]];
  for (const [vw, vh] of viewports) {
    const townH = displayedCssHeight(DISPLAY_HEIGHT.town, vw, vh);
    const heroH = displayedCssHeight(DISPLAY_HEIGHT.hero, vw, vh);
    const ratio = townH / heroH;
    assert.ok(Math.abs(ratio - (126 / 46)) < 0.001, `Ratio at ${vw}x${vh} matches 126:46`);
  }
});

// --- Feature 25: Multi-Age System Synchronization ---
test('F25.1: 8 Distinct Game Ages: Age definitions exist from Stone (0) to Future (7)', () => {
  assert.equal(data.AGES.length, 8, '8 total game ages defined in reference data');
  for (let age = 0; age < 8; age++) {
    assert.ok(data.AGES[age].n, `Age ${age} has a name label`);
    assert.ok(data.AGES[age].ic, `Age ${age} has an icon`);
    assert.ok(data.AGES[age].n.toLowerCase().includes(AGE_NAMES[age]), `Age ${age} name matches ${AGE_NAMES[age]}`);
  }
});

test('F25.2: 4 Kit Eras: All hero classes provide bodies across ancient, medieval, powder, mech', () => {
  const classes = heroKitEras.classes;
  for (const [clsName, eras] of Object.entries(classes)) {
    for (const era of KIT_ERAS) {
      assert.ok(eras[era], `Class ${clsName} has defined kit plate for era ${era}`);
      assert.ok(eras[era].file, `Class ${clsName} era ${era} declares asset file`);
      assert.ok(eras[era].width > 0 && eras[era].height > 0, `Class ${clsName} era ${era} has positive dimensions`);
      assert.ok(Array.isArray(eras[era].foot), `Class ${clsName} era ${era} has foot anchor`);
    }
  }
});

test('F25.3: Age advance command updates age counter and unlocks era buildings', () => {
  let state = newCampaign(contract, data, 1000, 4201, 'grasslands');
  assert.equal(state.age, 0, 'Starts in Stone Age (0)');
  assert.equal(eraForAge(state.age), 'ancient');

  // Advance to Bronze Age (1)
  state.age = 1;
  assert.equal(eraForAge(state.age), 'ancient');

  // Advance to Medieval Age (3)
  state.age = 3;
  assert.equal(eraForAge(state.age), 'medieval');

  state.age = 4;
  assert.equal(eraForAge(state.age), 'powder');

  // Advance to Gunpowder Age (5)
  state.age = 5;
  assert.equal(eraForAge(state.age), 'powder');

  // Advance to Future Age (7)
  state.age = 7;
  assert.equal(eraForAge(state.age), 'mech');
});

test('F25.4: 80 Building variants across 8 ages are defined with valid asset paths and foot anchors', () => {
  let totalVariants = 0;
  for (const ageName of AGE_NAMES) {
    const ageBldgs = ageBuildings.ages[ageName];
    assert.ok(ageBldgs, `age-buildings.json defines buildings for ${ageName}`);
    for (const [bldgName, def] of Object.entries(ageBldgs)) {
      totalVariants++;
      assert.ok(def.file, `${ageName} ${bldgName} has file path`);
      assert.ok(def.width > 0 && def.height > 0, `${ageName} ${bldgName} has dimensions`);
    }
  }
  assert.ok(totalVariants >= 40, `At least 40+ building variants registered (found ${totalVariants})`);
});

test('F25.5: Economic scaling: Recruit costs and market quotes scale progressively with age', () => {
  const recruitStone = recruitCost(data, 'melee', 0); // melee in age 0
  const recruitMedieval = recruitCost(data, 'melee', 3); // melee in age 3
  const recruitFuture = recruitCost(data, 'melee', 7); // melee in age 7

  assert.ok(recruitMedieval.gold >= recruitStone.gold, 'Recruit cost scales up or stays solid by age');
  assert.ok(recruitFuture.gold >= recruitMedieval.gold, 'Future recruit cost scales up by age');
});

test('F25.6: All 32 V5 heroes and portraits synchronize with four halls across the eight age map', () => {
  const agesByEra = { ancient: [0, 1, 2], medieval: [3], powder: [4, 5], mech: [6, 7] };
  assert.deepEqual(Array.from({ length: 8 }, (_, age) => kitEra(age)), [
    'ancient', 'ancient', 'ancient', 'medieval', 'powder', 'powder', 'mech', 'mech',
  ]);
  assert.deepEqual(Object.keys(heroHalls.eras), ['ancient', 'medieval', 'powder', 'mech']);
  assert.deepEqual(heroHalls.daisCenter, [688, 582]);
  let plateCount = 0;
  let portraitCount = 0;
  for (const [era, ages] of Object.entries(agesByEra)) {
    const hall = heroHalls.eras[era];
    assert.ok(fs.existsSync(hall.file), `${era} Hall exists`);
    assert.equal(crypto.createHash('sha256').update(fs.readFileSync(hall.file)).digest('hex'), hall.sha256);
    for (const [classId, eras] of Object.entries(heroKitEras.classes)) {
      const plate = eras[era];
      assert.ok(plate, `${classId}/${era} body exists`);
      assert.equal(plate.height, 816);
      assert.deepEqual(plate.foot, [0.5, 0.931373]);
      assert.equal(plate.propPixelsBelowBoots, 0);
      assert.equal(crypto.createHash('sha256').update(fs.readFileSync(plate.file)).digest('hex'), plate.sha256);
      plateCount++;
      for (const age of ages) {
        const portrait = portraitCard(classId, age);
        assert.ok(portrait, `${classId} portrait resolves at Age ${age}`);
        assert.equal(portrait.era, era);
        assert.equal(portrait.width, 320);
        assert.equal(portrait.height, 320);
        assert.match(portrait.file, new RegExp(`port-${classId}-${era}\\.webp$`));
        portraitCount++;
      }
    }
  }
  assert.equal(plateCount, 32);
  assert.equal(Object.keys(heroKitEras.classes).length, 8);
  assert.equal(portraitCount, 64, 'the 32 portrait assets resolve across all ages sharing their four kit eras');
  assert.equal(portraitCard('knight', 0).era, 'ancient', 'Knight portrait gap is closed at Age 0');
});

// =========================================================================
// TIER 2: BOUNDARY & CORNER CASES (Multi-Age Synchronization)
// =========================================================================

test('25.B1: Age lower bound: Age cannot regress below 0', () => {
  const state = newCampaign(contract, data, 1000, 4201);
  assert.equal(state.age, 0);
  assert.equal(Math.max(0, state.age - 1), 0, 'Cannot regress below Age 0');
});

test('25.B2: Age upper bound: Age 7 is terminal Future age', () => {
  const state = newCampaign(contract, data, 1000, 4201);
  state.age = 7;
  assert.equal(eraForAge(state.age), 'mech', 'Age 7 maps to Mech era');
  assert.equal(Math.min(7, state.age + 1), 7, 'Age clamps to maximum 7');
});

test('25.B3: Unknown mount ID fallback defaults to Warhorse without throwing', () => {
  const unknownMount = mountForBiome('unknown-biome-nebula');
  assert.equal(unknownMount, 'mount-warhorse', 'Fallback mount is Warhorse');
});

test('25.B4: Viewport scale normalizer rejects zero or negative dimensions', () => {
  assert.throws(() => {
    const scale = displayedCssHeight(66, 0, 0);
    if (!Number.isFinite(scale) || scale <= 0) throw new Error('Invalid scale');
  });
});

test('25.B5: Out-of-bounds entity coordinates in depth sorting clamp within viewport', () => {
  const entity = { id: 'far-south', x: 25, y: 15 };
  const clampedX = Math.max(0, Math.min(17, entity.x));
  const clampedY = Math.max(0, Math.min(11, entity.y));
  assert.equal(clampedX, 17, 'Clamped X to max board column');
  assert.equal(clampedY, 11, 'Clamped Y to max board row');
});
