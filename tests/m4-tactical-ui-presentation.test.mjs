import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  VAST_TACTICAL_GEOMETRY,
  battalionFormationOffsets,
  fireballAoECells,
  flyerArcPath,
  rangedTrajectoryArc,
  tacticalArenaBackdrop,
  tacticalBoardGeometry,
} from '../src/client/tactical-ui.js';
import { project, wideBoardCamera } from '../src/client/projection.js';
import data from '../src/data/reference-data.json' with { type: 'json' };
import contract from '../src/data/implementation-contract.json' with { type: 'json' };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readText = rel => fs.readFileSync(path.join(root, rel), 'utf8');

test('VAST_TACTICAL_GEOMETRY projects all 4 board corners inside 1376x768 and wideBoardCamera fits all target viewports', () => {
  const { cols, rows, sourceSize, worldToSource } = VAST_TACTICAL_GEOMETRY;
  assert.equal(cols, 18);
  assert.equal(rows, 12);
  assert.deepEqual(sourceSize, [1376, 768]);
  const corners = [[0, 0], [cols, 0], [cols, rows], [0, rows]];
  const projected = corners.map(pt => project(worldToSource, pt));
  for (const [sx, sy] of projected) {
    assert.ok(sx >= 0 && sx <= sourceSize[0], `source X ${sx} must lie inside [0..${sourceSize[0]}]`);
    assert.ok(sy >= 0 && sy <= sourceSize[1], `source Y ${sy} must lie inside [0..${sourceSize[1]}]`);
  }
  const boardTop = Math.min(...projected.map(([, y]) => y));
  const boardBottom = Math.max(...projected.map(([, y]) => y));
  for (const [width, height] of [[825, 375], [933, 424], [1280, 720], [1376, 768]]) {
    const fit = wideBoardCamera(sourceSize, width, height, boardTop, boardBottom);
    for (const [sx, sy] of projected) {
      const screenX = sx * fit.scale + fit.offset[0];
      const screenY = sy * fit.scale + fit.offset[1];
      assert.ok(screenX >= 0 && screenX <= width, `${width}x${height} screenX ${screenX} out of bounds`);
      assert.ok(screenY >= 0 && screenY <= height, `${width}x${height} screenY ${screenY} out of bounds`);
    }
  }
});

test('tacticalBoardGeometry toggles cleanly between 18x12 arena battles and 7x10 fallback skirmishes', () => {
  const legacy = contract.geometry.tactical;
  assert.equal(tacticalBoardGeometry(null, legacy), legacy);
  assert.equal(tacticalBoardGeometry({ stacks: [] }, legacy).cols, 7);

  const arenaBattle = {
    arena: {
      cols: 18,
      rows: 12,
      type: 'river-crossing',
      biome: 'plains',
      weather: 'rain',
      blocked: [[8, 0], [8, 1]],
      bridges: [{ id: 'north', cells: [[8, 2]] }],
      obstacles: [{ coord: [5, 5], kind: 'rock', height: 2 }],
    },
  };
  const resolved = tacticalBoardGeometry(arenaBattle, legacy);
  assert.equal(resolved.cols, 18);
  assert.equal(resolved.rows, 12);
  assert.deepEqual(resolved.worldToSource, VAST_TACTICAL_GEOMETRY.worldToSource);
  assert.equal(resolved.bridges.length, 1);
  assert.equal(resolved.obstacles.length, 1);
});

test('tacticalArenaBackdrop resolves every biome and arena type to an existing PNG file on disk', () => {
  assert.equal(tacticalArenaBackdrop(null, 'fallback.png'), 'fallback.png');
  const cases = [
    { type: 'open-field', biome: 'plains' },
    { type: 'open-field', biome: 'ruins' },
    { type: 'open-field', biome: 'desert' },
    { type: 'open-field', biome: 'snow' },
    { type: 'open-field', biome: 'forest' },
    { type: 'open-field', biome: 'hills' },
    { type: 'open-field', biome: 'swamp' },
    { type: 'open-field', biome: 'waste' },
    { type: 'river-crossing', biome: 'plains' },
    { type: 'citadel-siege', biome: 'ruins' },
    { type: 'mountain-pass', biome: 'mountain' },
  ];
  for (const arena of cases) {
    const file = tacticalArenaBackdrop({ arena }, 'fallback.png');
    assert.match(file, /^assets\/derivatives\/tactical-arenas-20261101\/arena-[a-z-]+\.png$/);
    assert.ok(fs.existsSync(path.join(root, file)), `Backdrop file must exist on disk: ${file}`);
  }
});

test('battalionFormationOffsets generates compact 1..8 soldier clusters with valid [dx, dy, scale] tuples', () => {
  assert.deepEqual(battalionFormationOffsets({ count: 1 }), [[0, 0, 1]]);
  for (const count of [2, 3, 4, 5, 6, 7, 8, 24]) {
    const cluster = battalionFormationOffsets({ maxCount: count, count });
    assert.equal(cluster.length, Math.min(8, count));
    for (const [dx, dy, scale] of cluster) {
      assert.ok(Number.isFinite(dx) && Math.abs(dx) <= 20, `dx ${dx} stays compact`);
      assert.ok(Number.isFinite(dy) && Math.abs(dy) <= 12, `dy ${dy} stays compact`);
      assert.ok(scale > 0.6 && scale <= 1, `scale ${scale} is positive and compact`);
    }
  }
});

test('fireballAoECells returns 9 interior cells and clamps corners cleanly on 18x12 and 7x10 boards', () => {
  const arena = { arena: { cols: 18, rows: 12 } };
  assert.equal(fireballAoECells([8, 5], arena).length, 9);
  assert.deepEqual(
    fireballAoECells([0, 0], arena),
    [[0, 0], [1, 0], [0, 1], [1, 1]],
  );
  assert.deepEqual(
    fireballAoECells({ x: 17, y: 11 }, arena),
    [[16, 10], [17, 10], [16, 11], [17, 11]],
  );
  assert.equal(fireballAoECells([6, 9], { stacks: [] }).length, 4);
});

test('rangedTrajectoryArc and flyerArcPath return valid SVG cubic/quadratic trajectory paths', () => {
  const arc = rangedTrajectoryArc([220, 420], [880, 360]);
  assert.match(arc, /^M [\d.-]+ [\d.-]+ Q [\d.-]+ [\d.-]+ [\d.-]+ [\d.-]+$/);
  const swoop = flyerArcPath([220, 420], [880, 360]);
  assert.match(swoop, /^M [\d.-]+ [\d.-]+ C [\d.-]+ [\d.-]+ [\d.-]+ [\d.-]+ [\d.-]+ [\d.-]+$/);
});

test('index.html, CSS, and main.js satisfy M4 Grimoire, HUD, trajectory, First Aid, URL, and line-ending contracts', () => {
  const html = readText('index.html');
  const gameCss = readText('src/client/game.css');
  const polishCss = readText('src/client/polish.css');
  const mainJs = readText('src/client/main.js');
  const tacticalUiJs = readText('src/client/tactical-ui.js');
  const m4TestJs = readText('tests/m4-tactical-ui-presentation.test.mjs');

  assert.match(html, /<dialog id="tactical-grimoire" closedby="any" aria-labelledby="grimoire-title" hidden>/);
  assert.match(html, /class="drag-handle"/);
  assert.match(html, /id="grimoire-close"/);
  assert.match(html, /id="grimoire-spells"/);
  assert.doesNotMatch(html, /https?:\/\//i, 'index.html must contain zero external URLs');

  for (const css of [gameCss, polishCss]) {
    assert.match(css, /#app\[data-view="tactical"\]\s*>\s*header #resources/);
  }
  assert.match(gameCss, /#tactical-grimoire\[data-positioned="1"\]\s*\{[^}]*margin:\s*0;/);
  assert.match(gameCss, /#tactical-grimoire \.drag-handle\s*\{[^}]*cursor:\s*grab;[^}]*touch-action:\s*none;/);
  assert.match(gameCss, /user-select:\s*none;/);
  assert.match(gameCss, /\.initiative\s*\{[^}]*overscroll-behavior:\s*none;[^}]*scroll-axis-lock:\s*none;/);
  assert.match(gameCss, /\.tactical-weather-layer[^}]*pointer-events:\s*none;/);
  assert.match(gameCss, /\.result-forces\[data-battalion-count="7"\],\s*\.result-forces\[data-battalion-count="8"\]/);
  assert.match(polishCss, /\.result-forces\[data-battalion-count="7"\][^}]*grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\);/);

  assert.match(mainJs, /SPELL_ICON_PATHS/);
  for (const id of Object.keys(data.SPELLS)) {
    const iconPath = `assets/derivatives/image-residual-executor-20261007/environment/icons/spells/spell-${id}.png`;
    assert.ok(mainJs.includes(iconPath), `main.js must reference static icon ${iconPath}`);
    assert.ok(fs.existsSync(path.join(root, iconPath)), `Spell icon must exist on disk: ${iconPath}`);
  }
  assert.match(mainJs, /!\('closedBy' in HTMLDialogElement\.prototype\)/);
  assert.match(mainJs, /setPointerCapture\?\./);
  assert.match(mainJs, /lostpointercapture/);
  assert.match(mainJs, /settlementSummary/);
  assert.match(mainJs, /dataset\.battalionCount\s*=\s*String\(originalForces\.length\)/);
  assert.match(mainJs, /calculateFirstAidRecovery/);
  assert.match(mainJs, /hasLineOfSight/);
  assert.match(mainJs, /data-spell-id/);

  // Line ending enforcement: CRLF on main.js and game.css; LF on tactical-ui.js and this test file
  assert.doesNotMatch(mainJs, /(^|[^\r])\n/, 'src/client/main.js must use strict CRLF line endings');
  assert.doesNotMatch(gameCss, /(^|[^\r])\n/, 'src/client/game.css must use strict CRLF line endings');
  assert.doesNotMatch(tacticalUiJs, /\r\n/, 'src/client/tactical-ui.js must use strict LF line endings');
  assert.doesNotMatch(m4TestJs, /\r\n/, 'tests/m4-tactical-ui-presentation.test.mjs must use strict LF line endings');
});
