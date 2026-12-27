import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import data from '../src/data/reference-data.json' with { type: 'json' };
import adventureWorlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import { adventureGeometryForWorld } from '../src/core/navigation.js';
import { getRegionDefinition } from '../src/core/campaign.js';
import { project } from '../src/client/projection.js';
import {
  adventureAmbientEffects,
  guardDangerAssessment,
  sampleRouteChevrons,
} from '../src/client/adventure-presentation.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Pass 1 CSS: no invalid ", @media" selector syntax and compositor-only keyframes', () => {
  const polish = read('src/client/polish.css');
  const gameCss = read('src/client/game.css');

  assert.doesNotMatch(polish, /,\s*@media\b/, 'polish.css has no invalid comma before @media');
  assert.match(polish, /@media \(prefers-reduced-motion: reduce\)\s*\{/, 'polish.css contains valid prefers-reduced-motion block');

  for (const [label, css, name] of [
    ['polish.css', polish, 'end-day-pulse'],
    ['polish.css', polish, 'adventure-shrine-pulse'],
    ['polish.css', polish, 'adventure-hero-idle'],
    ['polish.css', polish, 'adventure-banner-idle'],
    ['game.css', gameCss, 'tutorial-pulse'],
  ]) {
    const match = css.match(new RegExp(`@keyframes ${name}\\s*\\{([\\s\\S]*?\\n\\})`));
    assert.ok(match, `${label} defines @keyframes ${name}`);
    assert.doesNotMatch(match[1], /\b(box-shadow|border-color|filter|width|height|top|left)\s*:/, `${name} avoids non-compositor properties`);
    assert.doesNotMatch(match[1], /opacity:\s*0\.[^\d]/, `${name} avoids malformed "opacity: 0." token`);
  }
});

test('Pass 1 route chevrons: samples evenly spaced chevrons along curved paths', () => {
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], 4201);
  const points = [[5, 5], [6, 5], [7, 5], [8, 5]];
  const chevrons = sampleRouteChevrons(points, pt => project(geo.worldToSource, pt), 22, 14, 18);
  assert.ok(chevrons.length >= 4, `expected >= 4 evenly spaced chevrons, got ${chevrons.length}`);
  for (let i = 1; i < chevrons.length; i += 1) {
    const step = Math.hypot(chevrons[i].x - chevrons[i - 1].x, chevrons[i].y - chevrons[i - 1].y);
    assert.ok(step >= 18 && step <= 26, `expected ~22px chevron spacing, got ${step}`);
    assert.ok(Number.isFinite(chevrons[i].angleDeg), 'chevron orientation angle is finite');
  }
});

test('Pass 1 guard danger assessment: classifies weak, peer, strong, and deadly enemies relative to player army', () => {
  const strongArmy = [{ kind: 'role', type: 'knight', age: 2, rank: 2, count: 16 }];
  const weakPack = { stacks: [{ kind: 'creature', type: 'wolf', age: 0, rank: 0, count: 2 }] };
  const midPack = { stacks: [{ kind: 'role', type: 'knight', age: 2, rank: 2, count: 15 }] };
  const deadlyPack = { stacks: [{ kind: 'creature', type: 'wyvern', age: 5, rank: 3, count: 20 }] };

  assert.equal(guardDangerAssessment(strongArmy, weakPack, data, 1).label, 'Low');
  assert.equal(guardDangerAssessment(strongArmy, midPack, data, 3).label, 'Moderate');
  assert.equal(guardDangerAssessment(strongArmy, deadlyPack, data, 7).label, 'Deadly');
  assert.equal(guardDangerAssessment([], weakPack, data, 1).label, 'Deadly');
});

test('Pass 1 ambient FX: emits torch glow, typed shrine sparkles, and water-mask glints', () => {
  const geo = adventureGeometryForWorld(contract.geometry.adventure, adventureWorlds[0], 4201);
  const region = getRegionDefinition('grasslands');
  const hooks = adventureAmbientEffects(geo, 'grasslands', false, region);

  assert.ok(hooks.some(h => h.kind === 'torch-glow'), 'emits fort/town torch-glow hooks');
  const shrineHook = hooks.find(h => h.id === 'ambient-sparkle-shrine');
  assert.ok(shrineHook, 'emits shrine sparkle hook');
  assert.equal(shrineHook.shrineType, region.shrine.type, 'shrine sparkle preserves region shrine type');

  const waterSet = new Set((geo.terrainMasks?.water || []).map(([x, y]) => `${x},${y}`));
  const waterHooks = hooks.filter(h => h.kind === 'water-shimmer' || h.kind === 'waterfall-mist');
  assert.ok(waterHooks.length > 0, 'emits water shimmer / mist hooks when water mask exists');
  for (const h of waterHooks) {
    assert.ok(waterSet.has(`${Math.floor(h.x)},${Math.floor(h.y)}`), `water hook [${h.x}, ${h.y}] stays strictly on water mask`);
  }
});

test('Pass 1 shroud FX: keeps wispy translucent bands and preserves static shroud on resize in reducedMotion', () => {
  const fx = read('src/client/adventure-fx.js');
  assert.match(fx, /CLOUD_BASES = \[[\s\S]*?0\.4[4-9]\)/, 'CLOUD_BASES uses translucent 0.44-0.52 mist alpha');
  assert.match(fx, /function bakeCloudBase[\s\S]*?c\.scale\(rx,\s*ry\)/, 'bakeCloudBase paints elongated horizontal wispy cloud bands');
  assert.match(fx, /export function syncCanvasSize[\s\S]*?presentVisitedShroud\(/, 'syncCanvasSize re-presents visited shroud on resize');
});
