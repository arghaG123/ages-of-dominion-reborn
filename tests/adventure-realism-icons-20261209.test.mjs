import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

import { GAME_UI_ICON_FILES, gameIcon, gameIconElement } from '../src/client/game-icons.js';
import { dioramaEnemyOverride, HERO_DISPLAY_HEIGHT, HERO_ONFOOT_DISPLAY_HEIGHT, SIZE_LADDER, DISPLAY_HEIGHT, describeBlockedCell } from '../src/client/adventure-presentation.js';
import worlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import data from '../src/data/reference-data.json' with { type: 'json' };
import { newCampaign, command, reconcileAdventureSeal, validate } from '../src/core/campaign.js';
import { adventureGeometryForWorld, adventureMap, isOpen, routeTo } from '../src/core/navigation.js';

const ROOT = process.cwd();

test('1. All 40 painted game UI icons exist, hash-match provenance, and are <= 35 KB', () => {
  const uiEntries = Object.entries(GAME_UI_ICON_FILES).filter(([id]) => id !== 'brand-crest');
  assert.equal(uiEntries.length, 40, 'Must define exactly 40 painted game UI icons');
  if (GAME_UI_ICON_FILES['brand-crest']) {
    const crestPath = path.resolve(ROOT, GAME_UI_ICON_FILES['brand-crest']);
    assert.ok(fs.existsSync(crestPath), `Brand crest file must exist: ${GAME_UI_ICON_FILES['brand-crest']}`);
    assert.ok(fs.statSync(crestPath).size > 500, 'Brand crest file must be valid image');
  }

  const provenancePath = path.resolve(ROOT, 'assets/derivatives/game-ui-icons-20261209/provenance.json');
  assert.ok(fs.existsSync(provenancePath), 'provenance.json must exist');
  const provenance = JSON.parse(fs.readFileSync(provenancePath, 'utf8'));

  for (const [id, relPath] of uiEntries) {
    const fullPath = path.resolve(ROOT, relPath);
    assert.ok(fs.existsSync(fullPath), `Icon file must exist: ${relPath}`);
    const stat = fs.statSync(fullPath);
    assert.ok(stat.size <= 35840, `Icon ${id} size (${stat.size} B) must be <= 35 KB`);
    assert.ok(stat.size > 500, `Icon ${id} size (${stat.size} B) must be valid image`);

    // Verify SHA-256 against provenance
    const buf = fs.readFileSync(fullPath);
    const hash = crypto.createHash('sha256').update(buf).digest('hex');
    assert.equal(provenance[id]?.sha256, hash, `Provenance SHA-256 mismatch for ${id}`);

    // Verify gameIcon helper resolves
    const iconTag = gameIcon(id);
    assert.ok(iconTag.includes(relPath), `gameIcon must include ${relPath}`);
  }
});

test('2. Main client code uses painted game icons and radial HUD structure', () => {
  const mainSource = fs.readFileSync(path.resolve(ROOT, 'src/client/main.js'), 'utf8');

  // Radial HUD container and structure
  assert.ok(mainSource.includes('ensureAdventureRadialHud'), 'Radial HUD factory must be defined');
  assert.ok(mainSource.includes('adventure-radial-hud'), 'Radial HUD class must be present');
  assert.ok(mainSource.includes('adventure-orbital-medallion'), 'Orbital medallion class must be present');
  assert.ok(mainSource.includes('adventure-end-day-plaque'), 'End Day plaque class must be present');
  assert.ok(mainSource.includes('adventure-camera-button'), 'Camera button class must be present');

  // Primary navigation uses gameIconElement
  assert.ok(mainSource.includes('gameIconElement(`nav-${name}`') || mainSource.includes(`gameIconElement('nav-adventure'`), 'Nav rail must use nav-* icons');
  assert.ok(mainSource.includes(`gameIconElement('nav-kingdom'`), 'Dock / choices must use nav-kingdom icon');
  assert.ok(mainSource.includes(`gameIconElement('nav-hero'`), 'Dock / choices must use nav-hero icon');
  assert.ok(mainSource.includes(`gameIconElement('nav-army'`), 'Dock / choices must use nav-army icon');
  assert.ok(mainSource.includes(`gameIconElement('nav-war'`), 'Dock / choices must use nav-war icon');

  // Equipment slots use painted slot-* icons
  assert.ok(mainSource.includes(`gameIconElement(\`slot-\${slot}\``) || mainSource.includes(`gameIconElement('slot-'`), 'Equipment slots must use slot-* painted icons');

  // Header menu and save use painted icons
  assert.ok(mainSource.includes(`gameIconElement('ui-menu'`), 'Header menu must use ui-menu icon');
  assert.ok(mainSource.includes(`gameIconElement('ui-save'`), 'Header save must use ui-save icon');

  // Directional step compass buttons use ui-dir-arrow
  assert.ok(mainSource.includes(`gameIconElement('ui-dir-arrow'`), 'Step compass buttons must use ui-dir-arrow');

  // End day uses ui-end-day icon
  assert.ok(mainSource.includes(`gameIconElement('ui-end-day'`), 'End day button must use ui-end-day icon');

  // Avoid list in flushLabels includes .adventure-radial-hud
  assert.ok(mainSource.includes("'.adventure-radial-hud'"), 'flushLabels avoid list must include .adventure-radial-hud');

  // No dead-code glyph hacks allowed
  assert.doesNotMatch(mainSource, /if\s*\(\s*false\s*\).*glyph/);
});

test('3. Diorama bandit override and world scale ladder recalibration', () => {
  // Diorama override
  assert.equal(dioramaEnemyOverride('bandit')?.file, 'assets/derivatives/adventure-diorama-20261208/E02-bandit.webp');
  assert.equal(dioramaEnemyOverride('E02-bandit')?.file, 'assets/derivatives/adventure-diorama-20261208/E02-bandit.webp');
  assert.equal(dioramaEnemyOverride('wolf'), null);

  // Scale ladder
  assert.equal(HERO_DISPLAY_HEIGHT, 46, 'HERO_DISPLAY_HEIGHT must be 46');
  assert.equal(HERO_ONFOOT_DISPLAY_HEIGHT, 40, 'HERO_ONFOOT_DISPLAY_HEIGHT must be 40');
  assert.equal(DISPLAY_HEIGHT.resource, 28, 'resource scale must be 28');
  assert.equal(DISPLAY_HEIGHT.enemy, 38, 'enemy scale must be 38');
  assert.equal(DISPLAY_HEIGHT.shrine, 52, 'shrine scale must be 52');
  assert.equal(DISPLAY_HEIGHT.wyvern, 58, 'wyvern scale must be 58');
  assert.equal(DISPLAY_HEIGHT.dragon, 66, 'dragon scale must be 66');
});

test('4. Grasslands geometry repairs and zero road-site overlaps across all 12 realms', () => {
  const grasslands = worlds.find(w => w.id === 'grasslands');
  assert.ok(grasslands, 'grasslands world must exist');

  // Bridge count and bridges array
  assert.equal(grasslands.mapFeatures.bridges, 2, 'grasslands bridges count must be 2');
  assert.equal(grasslands.mapFeatures.playableCrossings, 2, 'grasslands playableCrossings must be 2');
  assert.equal(grasslands.geometry.bridges.length, 2, 'grasslands bridges array must have exactly 2 bridges');
  assert.ok(!grasslands.geometry.bridges.some(b => b.id === 'west-river-arch'), 'phantom west-river-arch must be removed');

  // Dwelling approach
  const dwelling = grasslands.geometry.sites.find(s => s.id === 'dwelling');
  assert.deepEqual(dwelling.approach, [6, 6], 'grasslands dwelling approach must be [6, 6]');

  // Shrine relocation off main road
  const shrine = grasslands.geometry.sites.find(s => s.id === 'shrine');
  assert.deepEqual(shrine.rect, [8, 4, 1, 1], 'grasslands shrine rect must be [8, 4, 1, 1]');
  assert.deepEqual(shrine.approach, [7, 4], 'grasslands shrine approach must be [7, 4]');

  // Impassable masks in grasslands
  const waterSet = new Set(grasslands.geometry.terrainMasks.water.map(p => `${p[0]},${p[1]}`));
  assert.ok(waterSet.has('3,4'), '[3,4] must be water');
  assert.ok(waterSet.has('4,4'), '[4,4] must be water');
  assert.ok(!waterSet.has('8,4'), '[8,4] must not be in water');

  // Check all 12 realms for zero road-site overlaps
  for (const world of worlds) {
    const geo = world.geometry;
    if (!geo.roads || !geo.sites) continue;
    for (const site of geo.sites) {
      const [sx, sy, sw, sh] = site.rect;
      for (const road of geo.roads) {
        if (!Array.isArray(road)) continue;
        for (const [rx, ry] of road) {
          const overlaps = rx >= sx && rx < sx + sw && ry >= sy && ry < sy + sh;
          assert.ok(!overlaps, `Road point [${rx}, ${ry}] must not overlap site ${site.id} rect [${sx},${sy},${sw},${sh}] in world ${world.id}`);
        }
      }
    }
  }
});

test('5. describeBlockedCell returns informative terrain feedback', () => {
  const geo = {
    terrainMasks: {
      water: [[1, 1]],
      cliffs: [[2, 2]],
      lava: [[3, 3]],
      bog: [[4, 4]],
      obstacles: [[5, 5]],
    },
    sites: [
      { id: 'shrine', rect: [8, 4, 1, 1] }
    ]
  };

  assert.equal(describeBlockedCell(geo, 1, 1), 'Deep water · impassable');
  assert.equal(describeBlockedCell(geo, 2, 2), 'Sheer cliff · impassable');
  assert.equal(describeBlockedCell(geo, 3, 3), 'Molten lava · impassable');
  assert.equal(describeBlockedCell(geo, 4, 4), 'Deep bog · impassable');
  assert.equal(describeBlockedCell(geo, 5, 5), 'Dense obstacle · impassable');
  assert.equal(describeBlockedCell(geo, 8, 4), 'Shrine · impassable structure');
  assert.equal(describeBlockedCell(geo, 9, 9), 'Blocked terrain');
  assert.equal(describeBlockedCell(null, 1, 1), 'Blocked terrain');

  // Also verify native adventure-worlds.json schema with singular cliff and geo.obstacles
  const nativeGeo = {
    terrainMasks: {
      water: [[1, 1]],
      cliff: [[2, 2]],
    },
    obstacles: [[5, 5]],
  };
  assert.equal(describeBlockedCell(nativeGeo, 2, 2), 'Sheer cliff · impassable');
  assert.equal(describeBlockedCell(nativeGeo, 5, 5), 'Dense obstacle · impassable');
});

test('6. Safe save reconciliation with reconcileAdventureSeal recovers blocked positions', () => {
  let state = newCampaign(contract, data, Date.now(), 5501, 'grasslands');
  state = command(state, { id: 'init-enter', type: 'ENTER_ADVENTURE', payload: {} }, state.clock, data);

  // Place hero deliberately on blocked cell [8, 4]
  state.adventure.x = 8;
  state.adventure.y = 4;
  state.defense = { adventureOrigin: [8, 4] };

  reconcileAdventureSeal(state.adventure, 'grasslands', 5501, state);

  assert.ok(state.adventure.x !== 8 || state.adventure.y !== 4, 'Reconciled hero must not be on blocked cell');
  // Destination should be reachable and open
  const grasslands = worlds.find(w => w.id === 'grasslands');
  const geo = grasslands.geometry;
  const isBlocked = geo.blocked.some(p => p[0] === state.adventure.x && p[1] === state.adventure.y);
  assert.ok(!isBlocked, `Reconciled position [${state.adventure.x}, ${state.adventure.y}] must not be blocked`);
});

test('7. Grasslands impassable water/cliff cells are blocked and all 12 realms x 20 layouts are valid', () => {
  const grasslands = worlds.find(w => w.id === 'grasslands');
  const gGeo = adventureGeometryForWorld(grasslands.geometry, grasslands, 5501);
  const gMap = adventureMap(gGeo);
  const hero = gGeo.anchors.hero.map(Math.floor);

  for (const [bx, by] of [[2, 4], [5, 4], [2, 5], [3, 5], [6, 3], [1, 0], [2, 0], [1, 1], [0, 9]]) {
    assert.equal(isOpen(gMap, bx, by), false, `Grasslands [${bx},${by}] must be impassable (isOpen === false)`);
    assert.throws(() => routeTo(gMap, hero, [bx, by]), /Blocked terrain/);
  }

  // Every realm must have materially accurate impassable coverage (>= 35 blocked cells) and 20 valid layouts
  for (const world of worlds) {
    assert.ok((world.geometry.blocked?.length || 0) >= 35, `${world.id} must have >= 35 blocked cells (got ${world.geometry.blocked?.length})`);
    const seenLayouts = new Set();
    for (let seed = 0; seed < 200 && seenLayouts.size < 20; seed += 1) {
      const geo = adventureGeometryForWorld(world.geometry, world, seed);
      seenLayouts.add(geo.layoutIndex);
      const map = adventureMap(geo);
      const start = geo.anchors.hero.map(Math.floor);
      assert.ok(isOpen(map, start[0], start[1]), `${world.id} hero start must be open`);
      for (const site of geo.sites) {
        assert.ok(isOpen(map, site.approach[0], site.approach[1]), `${world.id} ${site.id} approach must be open`);
        if (site.approach[0] !== start[0] || site.approach[1] !== start[1]) {
          routeTo(map, start, site.approach);
        }
      }
      for (const [id, pt] of Object.entries(geo.anchors)) {
        if (id === 'hero') continue;
        const cx = Math.floor(pt[0]);
        const cy = Math.floor(pt[1]);
        assert.ok(isOpen(map, cx, cy), `${world.id} anchor ${id} must be open`);
        assert.ok(!map.bridge.has(`${cx},${cy}`), `${world.id} anchor ${id} must not be on bridge`);
      }
    }
    assert.equal(seenLayouts.size, 20, `${world.id} must produce all 20 unique seeded layouts`);
  }
});

test('8. reconcileAdventureSeal recovers shifted v4 resolvedGuards while rejecting malformed strings', () => {
  let state = newCampaign(contract, data, Date.now(), 5501, 'grasslands');
  state = command(state, { id: 'init-enter', type: 'ENTER_ADVENTURE', payload: {} }, state.clock, data);

  // Simulate a saved v4 game where hero landed on blocked [2,4] and resolvedGuards has a shifted in-bounds key
  state.adventure.x = 2;
  state.adventure.y = 4;
  state.adventure.resolvedGuards = ['12,5'];
  reconcileAdventureSeal(state.adventure, 'grasslands', 5501, state);

  assert.equal(validate(state, data), true, 'Reconciled shifted v4 guard key and blocked hero must pass validate()');
  assert.equal(state.adventure.resolvedGuards.length, 1);

  // Malformed or out-of-bounds strings must still be rejected by validate()
  const badState = structuredClone(state);
  badState.adventure.resolvedGuards = ['99,99'];
  reconcileAdventureSeal(badState.adventure, 'grasslands', 5501, badState);
  assert.throws(() => validate(badState, data), /Invalid journey/);
});
