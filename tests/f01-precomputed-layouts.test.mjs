import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { performance } from 'node:perf_hooks';
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import adventureWorlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import adventureRegions from '../src/data/adventure-regions.json' with { type: 'json' };
import adventureLayouts from '../src/data/adventure-layouts.json' with { type: 'json' };
import {
  adventureGeometryForWorld,
  adventureLayoutIndex,
  adventureMap,
  computeAdventureInputDigest,
  computeWorldLayoutsLive,
  isOpen,
  reachableWithoutGuards,
  routeTo,
  siteApproachesRemainReachable,
} from '../src/core/navigation.js';

function seedsForAllTwentyLayouts(world) {
  const byIndex = new Map();
  for (let seed = 0; seed < 1024 && byIndex.size < 20; seed += 1) {
    const index = adventureLayoutIndex(world, seed);
    if (!byIndex.has(index)) byIndex.set(index, seed);
  }
  assert.equal(byIndex.size, 20, `${world.id} must yield seeds for all 20 layout indices`);
  return byIndex;
}

test('F01-1: Cold startup timing across all 12 worlds is < 200 ms and warm calls are < 0.2 ms', () => {
  const startCold = performance.now();
  const coldResults = adventureWorlds.map((world, idx) =>
    adventureGeometryForWorld(contract.geometry.adventure, world, 1000 + idx)
  );
  const coldMs = performance.now() - startCold;
  assert.equal(coldResults.length, 12);
  assert.ok(coldMs < 200, `Expected cold 12-world startup < 200 ms, got ${coldMs.toFixed(2)} ms`);

  const iterations = 120;
  const startWarm = performance.now();
  for (let i = 0; i < iterations; i += 1) {
    adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[i % 12], 2000 + i);
  }
  const warmAvgMs = (performance.now() - startWarm) / iterations;
  assert.ok(warmAvgMs < 0.2, `Expected warm average < 0.2 ms per call, got ${warmAvgMs.toFixed(4)} ms`);
});

test('F01-2: Precomputed JSON has valid inputDigest and 240 records (12 worlds x 20 layouts)', () => {
  const expectedDigest = crypto
    .createHash('sha256')
    .update(JSON.stringify({
      adventure: contract.geometry.adventure,
      worlds: adventureWorlds,
      regions: adventureRegions,
    }))
    .digest('hex');

  assert.equal(adventureLayouts.schema, 1);
  assert.equal(adventureLayouts.inputDigest, expectedDigest);
  assert.equal(
    computeAdventureInputDigest(contract.geometry.adventure, adventureWorlds, adventureRegions),
    expectedDigest
  );
  assert.equal(Object.keys(adventureLayouts.worlds).length, 12);
  let count = 0;
  for (const world of adventureWorlds) {
    const record = adventureLayouts.worlds[world.id];
    assert.ok(record, `Missing precomputed record for ${world.id}`);
    assert.equal(record.version, world.geometry.version);
    assert.equal(record.sourceSha256, world.geometry.sourceSha256);
    assert.equal(record.layouts.length, 20);
    count += record.layouts.length;
  }
  assert.equal(count, 240);
});

test('F01-3: All 240 precomputed layouts deep-equal live computation and pass legality checks', () => {
  let verifiedLayouts = 0;

  for (const world of adventureWorlds) {
    const region = adventureRegions.find(r => r.worldId === world.id);
    assert.ok(region, `Missing region for ${world.id}`);
    const seeds = seedsForAllTwentyLayouts(world);
    const liveUncached = computeWorldLayoutsLive(contract.geometry.adventure, world, { bypassCache: true });

    for (let index = 0; index < 20; index += 1) {
      const seed = seeds.get(index);
      const fast = adventureGeometryForWorld(contract.geometry.adventure, world, seed);
      const liveAnchors = { ...liveUncached.merged.anchors, ...liveUncached.layouts[index] };

      assert.equal(fast.layoutIndex, index);
      assert.equal(fast.layoutId, `${world.id}-layout-${index + 1}`);

      // Compare all fields against live uncached pinExitChokepoint + makeSeededLayouts
      assert.deepEqual(fast.anchors.hero, liveUncached.merged.anchors.hero, `${world.id}#${index} start`);
      assert.deepEqual(fast.exitSeal, liveUncached.merged.exitSeal, `${world.id}#${index} exitSeal`);
      assert.deepEqual(fast.fixedAnchorIds, liveUncached.merged.fixedAnchorIds, `${world.id}#${index} fixedAnchorIds`);
      assert.deepEqual(fast.anchors, liveAnchors, `${world.id}#${index} anchors`);
      assert.equal(
        fast.anchors['guard-mine']?.[0],
        fast.anchors['guard-cache']?.[0],
        `${world.id}#${index} guard-mine alias x`
      );
      assert.equal(
        fast.anchors['guard-mine']?.[1],
        fast.anchors['guard-cache']?.[1],
        `${world.id}#${index} guard-mine alias y`
      );
      assert.deepEqual([...fast.sites], [...liveUncached.merged.sites], `${world.id}#${index} sites`);
      assert.deepEqual(fast.roads, liveUncached.merged.roads, `${world.id}#${index} roads`);
      assert.deepEqual(fast.blocked, liveUncached.merged.blocked, `${world.id}#${index} blocked`);
      assert.deepEqual(fast.bridges, liveUncached.merged.bridges, `${world.id}#${index} bridges`);
      assert.deepEqual(fast.obstacles, liveUncached.merged.obstacles, `${world.id}#${index} obstacles`);

      // Verify sites.find legacy mine->outpost-fort alias and painted-landmark representation
      const mineAlias = fast.sites.find(site => site.id === 'mine');
      assert.equal(mineAlias?.id, 'outpost-fort', `${world.id}#${index} sites.find mine alias`);
      assert.equal(mineAlias?.representation, 'painted-landmark');
      const mill = fast.sites.find(site => site.id === 'mill');
      assert.equal(mill?.representation, 'painted-landmark');

      // Verify exit is defined in region and blocked behind guardian until cleared
      assert.ok(Array.isArray(region.exit?.cell), `${world.id} region exit cell`);
      const map = adventureMap(fast);
      const startCell = fast.anchors.hero.map(Math.floor);
      assert.ok(isOpen(map, startCell[0], startCell[1]), `${world.id}#${index} start open`);
      assert.equal(
        siteApproachesRemainReachable(fast, map, fast.anchors, startCell),
        true,
        `${world.id}#${index} siteApproachesRemainReachable`
      );

      const seen = reachableWithoutGuards(map, startCell);
      for (const site of fast.sites) {
        assert.ok(
          (site.approach[0] === startCell[0] && site.approach[1] === startCell[1])
            || seen.has(`${site.approach[0]},${site.approach[1]}`),
          `${world.id}#${index} ${site.id} approach reachable without guards`
        );
      }

      if (world.id === 'grasslands') {
        const cacheCell = fast.anchors['guard-cache'].map(Math.floor);
        const route = routeTo(map, startCell, cacheCell);
        const prev = route.cells.at(-2) || startCell;
        assert.ok(route.cost <= 3, `grasslands#${index} guard-cache cost <= 3 (got ${route.cost})`);
        assert.equal(prev[0] + 1 === cacheCell[0] && prev[1] === cacheCell[1], true, `grasslands#${index} west approach`);
      }

      verifiedLayouts += 1;
    }
  }

  assert.equal(verifiedLayouts, 240);
});

test('F01-4: Stale inputDigest and synthetic world/geometry fall back cleanly to live computation and warm mergedGeometryCache', () => {
  const tundra = adventureWorlds.find(w => w.id === 'tundra');
  const stalePrecomputed = {
    ...adventureLayouts,
    inputDigest: '0'.repeat(64),
  };

  const precomputedResult = adventureGeometryForWorld(contract.geometry.adventure, tundra, 4205);
  const staleFallbackResult = adventureGeometryForWorld(
    contract.geometry.adventure,
    tundra,
    4205,
    { precomputed: stalePrecomputed }
  );
  assert.deepEqual(staleFallbackResult.anchors, precomputedResult.anchors);
  assert.deepEqual(staleFallbackResult.exitSeal, precomputedResult.exitSeal);
  assert.deepEqual([...staleFallbackResult.sites], [...precomputedResult.sites]);
  assert.equal(staleFallbackResult.sites.find(s => s.id === 'mine')?.id, 'outpost-fort');

  // Synthetic modified world must bypass precomputed JSON and reflect modifications
  const syntheticWorld = structuredClone(tundra);
  syntheticWorld.geometry.sourceSha256 = 'f'.repeat(64);
  const candidateCell = [0, 0];
  if (!syntheticWorld.geometry.blocked.some(([x, y]) => x === candidateCell[0] && y === candidateCell[1])) {
    syntheticWorld.geometry.blocked.push(candidateCell);
  }
  const syntheticResult = adventureGeometryForWorld(contract.geometry.adventure, syntheticWorld, 4205);
  assert.equal(syntheticResult.sourceSha256, 'f'.repeat(64));
  assert.ok(syntheticResult.blocked.some(([x, y]) => x === 0 && y === 0));

  // Warm calls on the synthetic world hit mergedGeometryCache in < 0.2 ms average
  const startWarm = performance.now();
  for (let i = 0; i < 50; i += 1) {
    adventureGeometryForWorld(contract.geometry.adventure, syntheticWorld, 4205 + i);
  }
  const warmAvgMs = (performance.now() - startWarm) / 50;
  assert.ok(warmAvgMs < 0.2, `Expected synthetic warm cache average < 0.2 ms, got ${warmAvgMs.toFixed(4)} ms`);

  // Synthetic modified contract geometry also falls back cleanly
  const syntheticContractGeo = structuredClone(contract.geometry.adventure);
  const modContractResult = adventureGeometryForWorld(syntheticContractGeo, tundra, 4205);
  assert.deepEqual(modContractResult.anchors, precomputedResult.anchors);
});
