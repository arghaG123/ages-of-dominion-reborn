import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import data from '../src/data/reference-data.json' with { type: 'json' };
import adventureWorlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import {
  adventureCamera,
  lerpAdventureCameraCenter,
  minimapViewportFrustum,
  project,
  wheelZoomAdventureCamera,
} from '../src/client/projection.js';
import {
  DISPLAY_HEIGHT,
  SITE_ASSET,
  adventureAnchorLabel,
  biomeForAdventureWorld,
  contactShadowAttrs,
  displayHeightFor,
  enemyThreatLevel,
  mountForBiome,
  permanentHeroLabel,
  resolveGuardThreatLevel,
  segmentAdventureRoute,
} from '../src/client/adventure-presentation.js';
import { SITE_TITLES } from '../src/client/screen-presentation.js';
import { drawReviewMount } from '../src/client/actor.js';
import { adventureGeometryForWorld, adventureMap, routeTo, stepCost } from '../src/core/navigation.js';
import { command, deterministicGuardPack, newCampaign } from '../src/core/campaign.js';

function mockSvgElement(tag, attrs = {}) {
  const children = [];
  const attributes = { ...attrs };
  return {
    tag,
    attributes,
    children,
    append(...nodes) { children.push(...nodes); },
    setAttribute(k, v) { attributes[k] = String(v); },
    getAttribute(k) { return attributes[k]; },
  };
}

test('M2-01: wheelZoomAdventureCamera applies exponential zoom clamped to [1.0, 3.0] and preserves cursor world point', () => {
  const source = [1376, 768];
  const width = 1280;
  const height = 720;
  const startCenter = [688, 384];
  const cursor = [410, 250];

  // Zoom in (negative deltaY) from 1.5
  const zoomedIn = wheelZoomAdventureCamera(source, width, height, startCenter, 1.5, cursor, -120);
  const expectedZoom = 1.5 * Math.exp(120 * 0.0015);
  assert.ok(Math.abs(zoomedIn.zoom - expectedZoom) < 1e-9, 'Exponential wheel zoom factor matches Math.exp(-deltaY * 0.0015)');

  // Interior cursor world-point invariance: source point under cursor before and after zoom matches
  const afterCursorSourceX = (cursor[0] - zoomedIn.fit.offset[0]) / zoomedIn.fit.scale;
  const afterCursorSourceY = (cursor[1] - zoomedIn.fit.offset[1]) / zoomedIn.fit.scale;
  assert.ok(Math.abs(afterCursorSourceX - zoomedIn.cursorSource[0]) < 1e-6, 'Cursor X source point remains stationary during interior zoom');
  assert.ok(Math.abs(afterCursorSourceY - zoomedIn.cursorSource[1]) < 1e-6, 'Cursor Y source point remains stationary during interior zoom');

  // Extreme wheel-in clamps to 3.0; extreme wheel-out clamps to 1.0
  const maxZoom = wheelZoomAdventureCamera(source, width, height, startCenter, 2.5, cursor, -50000);
  assert.equal(maxZoom.zoom, 3, 'Zoom clamps strictly at upper bound 3.0');
  const minZoom = wheelZoomAdventureCamera(source, width, height, startCenter, 1.4, cursor, 50000);
  assert.equal(minZoom.zoom, 1, 'Zoom clamps strictly at lower bound 1.0');

  // Stage coverage invariant across desktop and mobile landscape viewports
  for (const [vw, vh] of [[1280, 720], [826, 375], [933, 420]]) {
    for (const c of [[0, 0], [vw / 2, vh / 2], [vw, vh]]) {
      for (const dy of [-240, 0, 240]) {
        const res = wheelZoomAdventureCamera(source, vw, vh, [200, 150], 1.8, c, dy);
        assert.ok(res.fit.offset[0] <= 1e-9 && res.fit.offset[1] <= 1e-9, 'No positive blank offset on top/left');
        assert.ok(res.fit.offset[0] + source[0] * res.fit.scale >= vw - 1e-6, 'Right map edge covers viewport');
        assert.ok(res.fit.offset[1] + source[1] * res.fit.scale >= vh - 1e-6, 'Bottom map edge covers viewport');
      }
    }
  }
});

test('M2-02: lerpAdventureCameraCenter interpolates smoothly and snaps immediately under reducedMotion', () => {
  const from = [300, 220];
  const target = [700, 420];

  // Immediate snap when reducedMotion is enabled
  assert.deepEqual(lerpAdventureCameraCenter(from, target, 0.24, true), target);
  // Immediate snap when currentCenter is null
  assert.deepEqual(lerpAdventureCameraCenter(null, target, 0.24, false), target);

  // Smooth step moves monotonically toward target
  const step1 = lerpAdventureCameraCenter(from, target, 0.25, false);
  assert.equal(step1[0], 400);
  assert.equal(step1[1], 270);

  // Iterative convergence reaches exact target
  let cur = from;
  for (let i = 0; i < 40; i += 1) {
    cur = lerpAdventureCameraCenter(cur, target, 0.28, false, 0.5);
  }
  assert.deepEqual(cur, target, 'Camera lerp converges cleanly onto targetCenter');

  assert.throws(() => lerpAdventureCameraCenter(from, [NaN, 10]), RangeError);
});

test('M2-03: minimapViewportFrustum projects visible camera window into grid bounds and shrinks on zoom', () => {
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], 1000);
  const source = geo.sourceSize ?? [1376, 768];
  const center = project(geo.worldToSource, [8, 4.5]);

  const fit1 = adventureCamera(source, 1280, 720, center, 1.0);
  const fit2 = adventureCamera(source, 1280, 720, center, 2.5);
  const frustum1 = minimapViewportFrustum(fit1, geo.worldToSource, geo.cols, geo.rows);
  const frustum2 = minimapViewportFrustum(fit2, geo.worldToSource, geo.cols, geo.rows);

  assert.ok(frustum1 && frustum2);
  assert.ok(frustum1.x >= 0 && frustum1.y >= 0);
  assert.ok(frustum1.x + frustum1.width <= geo.cols + 1e-6);
  assert.ok(frustum1.y + frustum1.height <= geo.rows + 1e-6);
  assert.ok(frustum2.width < frustum1.width, 'Zooming in shrinks minimap frustum width');
  assert.ok(frustum2.height < frustum1.height, 'Zooming in shrinks minimap frustum height');
  assert.equal(minimapViewportFrustum(fit1, [0, 0, 0, 0, 0, 0], 16, 9), null, 'Singular matrix returns null safely');
});

test('M2-04: Biome-harmonized hero mounts resolve across all 12 worlds and render biome accents', () => {
  assert.equal(mountForBiome('plains'), 'mount-warhorse');
  assert.equal(mountForBiome('desert'), 'mount-camel');
  assert.equal(mountForBiome('snow'), 'mount-stag');
  assert.equal(mountForBiome('forest'), 'mount-stag');
  assert.equal(mountForBiome('swamp'), 'mount-swamp-beast');
  assert.equal(mountForBiome('water'), 'mount-sea-steed');
  assert.equal(mountForBiome('coastal'), 'mount-sea-steed');
  assert.equal(mountForBiome('unknown-nebula'), 'mount-warhorse');

  const seenMounts = new Set();
  for (const world of adventureWorlds) {
    const biome = biomeForAdventureWorld(world);
    const mountId = mountForBiome(biome);
    assert.ok(
      ['mount-warhorse', 'mount-camel', 'mount-stag', 'mount-swamp-beast', 'mount-sea-steed'].includes(mountId),
      `${world.id} (${biome}) -> ${mountId}`
    );
    seenMounts.add(mountId);
  }
  assert.equal(seenMounts.size, 5, 'All 5 biome-harmonized mounts are represented across the 12 worlds');

  // Verify SVG mount rendering attaches data-mount-id and biome accents without breaking saddle anchor
  for (const [mountId, expectedAccent] of [
    ['mount-warhorse', null],
    ['mount-stag', 'stag-antlers'],
    ['mount-camel', 'camel-caparison'],
    ['mount-swamp-beast', 'swamp-crest'],
    ['mount-sea-steed', 'sea-fin'],
  ]) {
    const host = mockSvgElement('g');
    const rendered = drawReviewMount(host, mockSvgElement, { x: 240, y: 320, facing: 1, mountId });
    assert.ok(rendered?.root, `drawReviewMount renders ${mountId}`);
    assert.equal(rendered.root.attributes['data-mount-id'], mountId);
    assert.ok(Number.isFinite(rendered.saddle.x) && Number.isFinite(rendered.saddle.y));
    const accent = rendered.root.children.find(child => child.attributes?.['data-mount-accent']);
    if (expectedAccent) {
      assert.equal(accent?.attributes['data-mount-accent'], expectedAccent);
    } else {
      assert.equal(accent, undefined);
    }
  }
});

test('M2-05: segmentAdventureRoute splits reachable current-turn steps from multi-turn steps continuously', () => {
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], 1000);
  const map = adventureMap(geo);
  const start = geo.anchors.hero.map(Math.floor);
  const farSite = geo.sites.find(site => site.id === 'ruin') || geo.sites.find(site => site.id === 'dwelling');
  const route = routeTo(map, start, farSite.approach);
  assert.ok(route.cells.length >= 4, 'Route across valley has multiple steps');

  // Full moves: entire route is current-turn reachable
  const full = segmentAdventureRoute(start, route.cells, (cell, _i, prev) => stepCost(map, prev, cell), route.cost + 2);
  assert.equal(full.isMultiTurn, false);
  assert.equal(full.currentTurnCells.length, route.cells.length);
  assert.equal(full.futureTurnCells.length, 0);
  assert.equal(full.turnThresholdCell, null);

  // Partial moves (2 moves): split into current emerald segment and future amber segment connected at turnThresholdCell
  const partial = segmentAdventureRoute(start, route.cells, (cell, _i, prev) => stepCost(map, prev, cell), 2);
  assert.equal(partial.isMultiTurn, true);
  assert.ok(partial.currentTurnCells.length >= 1 && partial.currentTurnCells.length < route.cells.length);
  assert.deepEqual(partial.turnThresholdCell, partial.currentTurnCells.at(-1));
  assert.deepEqual(partial.currentTurnPoints[0], start);
  assert.deepEqual(partial.currentTurnPoints.at(-1), partial.turnThresholdCell);
  assert.deepEqual(partial.futureTurnPoints[0], partial.turnThresholdCell, 'Future polyline connects seamlessly at threshold cell');
  assert.deepEqual(partial.futureTurnPoints.at(-1), route.cells.at(-1));

  // Exhausted moves (0 moves): entire route is beyond-turn
  const none = segmentAdventureRoute(start, route.cells, (cell, _i, prev) => stepCost(map, prev, cell), 0);
  assert.equal(none.isMultiTurn, true);
  assert.equal(none.currentTurnCells.length, 0);
  assert.equal(none.futureTurnCells.length, route.cells.length);
  assert.equal(none.turnThresholdCell, null);
  assert.deepEqual(none.futureTurnPoints[0], start);
});

test('M2-06: Graduated Lvl 1-7 guard threat badges and strict entity display sizing / grounding', () => {
  let state = newCampaign(contract, data, 1000, 4242, 'grasslands');
  state = command(state, { id: 'enter', type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);

  for (const [key, guardId, expectedTier] of [
    ['2,2', 'guard-skirmish', 1],
    ['10,5', 'guard-cache', 2],
    ['15,8', 'guard-dragon', 7],
  ]) {
    state.adventure.encounterPacks[key] = deterministicGuardPack(state, data, 'grasslands', key, guardId);
    const tier = resolveGuardThreatLevel(state, key, guardId);
    assert.equal(tier, expectedTier);
    const badgeLabel = adventureAnchorLabel({ kind: 'guard', creatureName: 'Pack', level: tier });
    assert.equal(badgeLabel, `Lvl ${expectedTier} · Pack`);
  }

  // Clamp out-of-range tiers strictly into [1, 7]
  state.adventure.encounterPacks['3,3'] = { tier: 99, stacks: [] };
  assert.equal(resolveGuardThreatLevel(state, '3,3', 'guard-boss'), 7);
  state.adventure.encounterPacks['3,4'] = { tier: 0, stacks: [] };
  assert.equal(resolveGuardThreatLevel(state, '3,4', 'guard-ruin'), 1);
  assert.equal(enemyThreatLevel('guard-exit', 7), 7);

  // Sizing ladder and grounding invariants
  assert.ok(DISPLAY_HEIGHT.town > DISPLAY_HEIGHT.settlement);
  assert.ok(DISPLAY_HEIGHT.settlement > DISPLAY_HEIGHT.site);
  assert.ok(DISPLAY_HEIGHT.site > DISPLAY_HEIGHT.hero);
  assert.ok(DISPLAY_HEIGHT.hero > DISPLAY_HEIGHT.enemy);
  assert.ok(DISPLAY_HEIGHT.enemy > DISPLAY_HEIGHT.resource);
  assert.equal(displayHeightFor('enemy', 'dragon-red'), 86);
  assert.equal(permanentHeroLabel(), null);
  const shadow = contactShadowAttrs(64);
  assert.ok(shadow.rx > shadow.ry && shadow.ry >= 4);
});

test('M2-07: Zero-mine Adventure guarantee, 240-layout clean anchors, CRLF, and pure core invariants', () => {
  assert.equal('mine' in SITE_ASSET, false);
  assert.equal(SITE_ASSET['outpost-fort'], 'S06-hostile-fort');
  assert.equal('mine' in SITE_TITLES, false);
  assert.equal(SITE_TITLES['outpost-fort'], 'Watchtower outpost');

  // Verify all 12 worlds x 20 layouts expose zero enumerable guard-mine anchors while preserving non-enumerable legacy getter
  for (const world of adventureWorlds) {
    for (let seed = 0; seed < 80; seed += 1) {
      const geo = adventureGeometryForWorld(contract.geometry.adventure, world, seed);
      assert.equal(Object.keys(geo.anchors).includes('guard-mine'), false, `${world.id} seed ${seed} has no enumerable guard-mine`);
      assert.equal(Object.entries(geo.anchors).some(([k]) => k === 'guard-mine'), false, `${world.id} seed ${seed} entries omit guard-mine`);
      assert.equal(Object.prototype.propertyIsEnumerable.call(geo.anchors, 'guard-mine'), false, `${world.id} seed ${seed} guard-mine is non-enumerable`);
      assert.deepEqual(geo.anchors['guard-mine'], geo.anchors['guard-cache'], `${world.id} seed ${seed} legacy getter aliases guard-cache`);
    }
  }

  // Verify CRLF preservation on main.js and game.css and modern drag/wheel listeners
  const mainSrc = fs.readFileSync('src/client/main.js', 'utf8');
  const cssSrc = fs.readFileSync('src/client/game.css', 'utf8');
  assert.equal(/(?<!\r)\n/.test(mainSrc), false, 'src/client/main.js must contain zero bare LF line endings');
  assert.equal(/(?<!\r)\n/.test(cssSrc), false, 'src/client/game.css must contain zero bare LF line endings');
  assert.ok(mainSrc.includes('{ passive: false }'), 'Wheel listener uses { passive: false }');
  assert.ok(mainSrc.includes('lostpointercapture'), 'Pointer gesture handles lostpointercapture');
  assert.ok(cssSrc.includes('-webkit-user-select: none;'), 'game.css includes -webkit-user-select: none before user-select: none');
});
