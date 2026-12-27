import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { adventureAnchorLabel, adventureTravelMotion, appendFeatheredContactShadow, biomeSpriteTint, contactShadowAttrs, heroCssHeight, paintAdventureSites, rowDepthScale, segmentAdventureRoute, SIZE_LADDER, DISPLAY_HEIGHT } from '../src/client/adventure-presentation.js';
import worlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import { adventureGeometryForWorld, adventureMap, anchorGroundFault } from '../src/core/navigation.js';
import { canConfirmRoute } from '../src/client/screen-presentation.js';
import { GAME_UI_ICON_FILES } from '../src/client/game-icons.js';
import {
  functionSource,
  functionBody,
  statementsIn,
  returnKeywords,
  cssRules as styleRules,
  declarations,
  callArguments,
  arrowBody,
  bindCommit,
  runCellClick,
  matchingBrace,
} from 'file:///C:/Users/pupan/teamwork_projects/adventure-map-aaa-overhaul/scratch/challenger-m2/map-card-adversarial.mjs';
import {
  allocationHits,
  hotPathSources,
  fxCallSites,
  canvasAcceptance,
  runUnchangedTimer,
  runIdlePaint,
  runUnchangedFrame,
  runTravelSteps,
  runPauseMatrix,
  runFxPause,
} from 'file:///C:/Users/pupan/teamwork_projects/adventure-map-aaa-overhaul/scratch/challenger-m3/frame-adversarial.mjs';
import {
  ADVENTURE_WEATHER_REALMS,
  weatherPresetIndex,
  weatherBehavior,
  advanceParticle,
  advancedX,
  advancedY,
  shroudCovers,
  rewardForAction,
  syncVisitedShroud,
  render as renderAdventureShroud,
} from '../src/client/adventure-fx.js';
import { arm, applySettings, suspendAudio, resumeAudio, audioCounts, hoofTick, pickupSound, shrineSound, guardWarning } from '../src/client/audio.js';
import { shroudReport, cacheReward, routeMarks, silentHooks, pausedShroudVisit, worldRewards } from 'file:///C:/Users/pupan/teamwork_projects/adventure-map-aaa-overhaul/scratch/worker-a-m8/m8-checks.mjs';
import { pauseVisitReport, shroudCoverRows, routeWorstCase, rewardWorstCase, silenceWorstCase, redrawAllocationRows } from 'file:///C:/Users/pupan/teamwork_projects/adventure-map-aaa-overhaul/scratch/challenger-m8/m8-adversarial.mjs';
import {
  SHARED_ATMOSPHERES,
  DISTINCT_ATMOSPHERES,
  IDLE_HOOKS,
  mediaDisables,
  markerAnimation,
  settingDisables,
  behaviorKey,
} from 'file:///C:/Users/pupan/teamwork_projects/adventure-map-aaa-overhaul/scratch/worker-a-m4/m4-checks.mjs';
import { heroTravelEase, travelProgress, travelSample } from '../src/client/motion.js';
import { mountGait } from '../src/client/actor.js';
import { adventureCamera, lerpAdventureCameraCenter, project, wheelZoomAdventureCamera } from '../src/client/projection.js';
import {
  openingZooms,
  runTravelCamera,
  runTravelArrival,
  runOffscreenReturn,
  travelFollowWiring,
  runMinimapCenter,
  minimapWiring,
  minimapPointerValue,
} from 'file:///C:/Users/pupan/teamwork_projects/adventure-map-aaa-overhaul/scratch/worker-a-m6/m6-checks.mjs';
import {
  entryZoomLiterals,
  runEntryReset,
  runDragThroughCompletion,
  runCompletionFrame,
  runClockReturn,
  minimapSelfPointerValues,
  runMinimapPointer,
} from 'file:///C:/Users/pupan/teamwork_projects/adventure-map-aaa-overhaul/scratch/challenger-m6/camera-adversarial.mjs';
import {
  cornerGap,
  easeWindows,
  heroEaseWired,
  gaitContinuity,
  steppedHero,
} from 'file:///C:/Users/pupan/teamwork_projects/adventure-map-aaa-overhaul/scratch/worker-a-m5/m5-checks.mjs';
import {
  rightAnglePolylines,
  straightPolylines,
  endpointPolylines,
  pureVerticalPolylines,
  verticalStepPolylines,
  rightAngleJoints,
  straightDrift,
  sampleParameters,
  easedSpan,
  gaitSweep,
} from 'file:///C:/Users/pupan/teamwork_projects/adventure-map-aaa-overhaul/scratch/challenger-m5/travel-adversarial.mjs';
import {
  presetHoles,
  probePresetLookups,
  particleFingerprint,
  particleTwins,
  weatherFrameLeaks,
  idleAdvanceReport,
  weatherHotPath,
  gateTreatment,
} from 'file:///C:/Users/pupan/teamwork_projects/adventure-map-aaa-overhaul/scratch/challenger-m4/m4-adversarial.mjs';
import {
  ANCHOR_SEEDS,
  FALSY_SHADOW_IDS,
  FLAT_SHADOW_FILLS,
  HERO_BAND_CALLS,
  LIVE_OBSTACLE_LISTS,
  NAMED_CLOSED,
  SHADOW_IDS,
  SHADOW_WIDTHS,
  TUNDRA_CLIFF_GUARD,
  assertFeatheredShadow,
  closureKind,
  emptyLiveGeometry,
  injectedReferenceWorld,
  maskCells,
  openMaps,
  placedClosure,
  referenceCells,
} from 'file:///C:/Users/pupan/teamwork_projects/adventure-map-aaa-overhaul/scratch/challenger-m7/ground-adversarial.mjs';

const main = fs.readFileSync(new URL('../src/client/main.js', import.meta.url), 'utf8');
const polish = fs.readFileSync(new URL('../src/client/polish.css', import.meta.url), 'utf8');
const game = fs.readFileSync(new URL('../src/client/game.css', import.meta.url), 'utf8');
const fxSource = fs.readFileSync(new URL('../src/client/adventure-fx.js', import.meta.url), 'utf8');
const motionSource = fs.readFileSync(new URL('../src/client/motion.js', import.meta.url), 'utf8');
const htmlSource = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function sliceBetween(source, startText, endText) {
  const start = source.indexOf(startText);
  const end = source.indexOf(endText, start + startText.length);
  assert.ok(start >= 0 && end > start, `${startText} is present before ${endText}`);
  return source.slice(start, end);
}

function glyphPath(source, key) {
  const found = source.match(new RegExp(`${key}:\\s*'([^']*)'`));
  return found?.[1] || '';
}

function resolveIcon(expr, source) {
  const literal = expr.match(/^'([^']*)'$/);
  if (literal) return literal[1];
  const named = expr.match(/^(?:uiGlyphs|navGlyphs)\.(\w+)$/);
  return named ? glyphPath(source, named[1]) : '';
}

function glyphElement(source) {
  return sliceBetween(source, 'function glyph(d)', 'function resources()');
}

function readNumber(tokens, index) {
  const value = Number(tokens[index]);
  assert.equal(Number.isFinite(value), true, `path number at ${index}`);
  return value;
}

function filledArea(d) {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g);
  assert.ok(tokens, 'icon path has commands');
  let i = 0;
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  let area = 0;
  let points = [];
  const add = (px, py) => {
    points.push([px, py]);
    x = px;
    y = py;
  };
  const flush = () => {
    if (points.length >= 3) {
      let signed = 0;
      for (let k = 0; k < points.length; k += 1) {
        const [x1, y1] = points[k];
        const [x2, y2] = points[(k + 1) % points.length];
        signed += x1 * y2 - x2 * y1;
      }
      area += Math.abs(signed) / 2;
    }
    points = [];
  };
  while (i < tokens.length) {
    const cmd = tokens[i];
    i += 1;
    if (cmd === 'M' || cmd === 'm') {
      flush();
      const nx = cmd === 'm' ? x + readNumber(tokens, i) : readNumber(tokens, i);
      i += 1;
      const ny = cmd === 'm' ? y + readNumber(tokens, i) : readNumber(tokens, i);
      i += 1;
      sx = nx;
      sy = ny;
      add(nx, ny);
    } else if (cmd === 'L' || cmd === 'l') {
      const nx = cmd === 'l' ? x + readNumber(tokens, i) : readNumber(tokens, i);
      i += 1;
      const ny = cmd === 'l' ? y + readNumber(tokens, i) : readNumber(tokens, i);
      i += 1;
      add(nx, ny);
    } else if (cmd === 'H' || cmd === 'h') {
      const nx = cmd === 'h' ? x + readNumber(tokens, i) : readNumber(tokens, i);
      i += 1;
      add(nx, y);
    } else if (cmd === 'V' || cmd === 'v') {
      const ny = cmd === 'v' ? y + readNumber(tokens, i) : readNumber(tokens, i);
      i += 1;
      add(x, ny);
    } else if (cmd === 'A' || cmd === 'a') {
      const rx = readNumber(tokens, i);
      i += 1;
      const ry = readNumber(tokens, i);
      i += 1;
      i += 1;
      i += 1;
      i += 1;
      const nx = cmd === 'a' ? x + readNumber(tokens, i) : readNumber(tokens, i);
      i += 1;
      const ny = cmd === 'a' ? y + readNumber(tokens, i) : readNumber(tokens, i);
      i += 1;
      const dx = nx - x;
      const dy = ny - y;
      const len = Math.hypot(dx, dy) || 1;
      const bulge = Math.max(rx, ry);
      add(x + dx / 2 - (dy / len) * bulge, y + dy / 2 + (dx / len) * bulge);
      add(nx, ny);
    } else if (cmd === 'Z' || cmd === 'z') {
      add(sx, sy);
      flush();
    } else {
      assert.fail(`unsupported icon command ${cmd}`);
    }
  }
  flush();
  return area;
}

const INVISIBLE_BARS = new Set(['M5 12 H19', 'M5 12 H19 M12 5 V19']);

function assertFilledIcon(path, source) {
  assert.ok(path, 'icon path resolves');
  assert.equal(INVISIBLE_BARS.has(path), false, `icon is not an invisible stroke-only bar: ${path}`);
  const glyph = glyphElement(source);
  const fill = glyph.match(/setAttribute\(\s*'fill'\s*,\s*'([^']+)'\s*\)/);
  assert.ok(fill, 'glyph sets a fill');
  assert.notEqual(fill[1], 'none', 'glyph fill is not none');
  assert.equal(fill[1], 'currentColor');
  assert.doesNotMatch(glyph, /setAttribute\(\s*'stroke'\s*,\s*'none'/);
  assert.ok(filledArea(path) > 1, `icon path is a filled area, not a stroke-only line: ${path}`);
}

test('Zoom Out, Zoom In, Follow Hero, and Adventure quick actions use painted gameIconElement icons', () => {
  const camera = sliceBetween(main, 'function paintAdventureCameraControls(host)', 'function paintTacticalHeroPlaque(host, battle)');
  const quick = sliceBetween(main, 'function paintAdventureQuickAccess(host)', 'function isAdventureReducedMotion()');
  for (const [choiceId, iconId] of [
    ['camera-out', 'ui-zoom-out'],
    ['camera-hero', 'ui-center-hero'],
    ['camera-in', 'ui-zoom-in'],
  ]) {
    assert.ok(camera.includes(`'${choiceId}'`), `camera includes ${choiceId}`);
    assert.ok(camera.includes(`'${iconId}'`), `camera maps ${choiceId} to ${iconId}`);
    assert.ok(GAME_UI_ICON_FILES[iconId], `GAME_UI_ICON_FILES defines ${iconId}`);
  }
  assert.match(camera, /gameIconElement\(cameraIconMap\[id\]/);
  for (const [quickId, iconId] of [
    ['quests', 'ui-quests'],
    ['bag', 'ui-bag'],
    ['camp', 'ui-camp'],
    ['diplomacy', 'ui-diplomacy'],
    ['places', 'ui-places'],
    ['end-day', 'ui-end-day'],
  ]) {
    assert.ok(quick.includes(quickId), `quick access includes ${quickId}`);
    assert.ok(quick.includes(`'${iconId}'`), `quick access maps ${quickId} to ${iconId}`);
    assert.ok(GAME_UI_ICON_FILES[iconId], `GAME_UI_ICON_FILES defines ${iconId}`);
  }
  assert.match(quick, /gameIconElement\(iconIdMap\[id\]/);
  assert.match(quick, /`adventure-quick:\$\{id\}`/);
});

test('minimap title comes from the active realm', () => {
  const minimap = sliceBetween(main, 'function paintAdventureMinimap(', 'function showCombatResult(kind)');
  assert.match(minimap, /campaignWorld\?\.title/);
  assert.match(minimap, /getRegionDefinition\([^)]*\)\?\.title/);
  assert.match(minimap, /label\.textContent = realmTitle/);
  assert.doesNotMatch(minimap, /['"]VALLEY['"]/);
});

test('integrated maps do not paint the muddy road network', () => {
  const adventure = sliceBetween(main, 'function adventure()', 'const classChoiceOpen');
  assert.match(adventure, /if \(!frameFit\.fit\?\.crossing && !isIntegratedAdventureMap\(campaignWorld\)\) paintAdventureRoadNetwork\(world, geo, matrix, campaignWorld\);/);
  assert.match(main, /function paintAdventureRoadNetwork\(world, geo, matrix, campaignWorld\)/);
});

test('flushLabels avoids adventure chrome', () => {
  const flush = sliceBetween(main, 'function flushLabels()', 'function stackHealth(stack)');
  for (const selector of ['#nav', '#scene-ui', '.adventure-hero-panel', '.adventure-camera-controls', '.adventure-quick-access', '#adventure-minimap']) {
    assert.ok(flush.includes(selector), `avoid list includes ${selector}`);
  }
});

test('guard anchor aria uses a middle dot', () => {
  const anchor = sliceBetween(main, 'function paintAdventureAnchor(', 'function appendAdventureCard(');
  assert.match(anchor, /`Lvl \$\{threatLevel\} \u00B7 \$\{creatureName\}`/);
  assert.doesNotMatch(anchor, /`Lvl \$\{threatLevel\} \? \$\{creatureName\}`/);
});

test('End Day is not duplicated onto the dock or map cards', () => {
  const quick = sliceBetween(main, 'function paintAdventureQuickAccess(host)', 'function isAdventureReducedMotion()');
  const cards = sliceBetween(main, 'function paintAdventureMapCards()', 'function adventure()');
  const adventure = sliceBetween(main, 'function adventure()', 'const classChoiceOpen');
  assert.equal([...quick.matchAll(/\['end-day'/g)].length, 1);
  assert.match(quick, /`adventure-quick:\$\{id\}`/);
  assert.doesNotMatch(cards, /camp-end-day|edge-route-end-day|End Day|End day/);
  assert.match(adventure, /button\('End day · Restore daily movement',[\s\S]*?'adventure-end-day'\)\)/);
  assert.doesNotMatch(adventure, /'adventure-end-day',\s*(?:true|state\.adventure\.moves)/);
});

test('realm plaque sits in the top-left HUD', () => {
  const rules = [...polish.matchAll(/#app\[data-view="adventure"\] #scene-ui\.game-status(?!\.adventure-town)\s*\{([^}]+)\}/g)];
  assert.ok(rules.length >= 2, 'desktop and compact realm plaque rules exist');
  for (const rule of rules) {
    const left = rule[1].match(/left:\s*(\d+)px/);
    const top = rule[1].match(/top:\s*(\d+)px/);
    assert.ok(left, 'realm plaque sets left');
    assert.ok(Number(left[1]) <= 124, `realm plaque left ${left[1]}px is in the top-left HUD`);
    assert.ok(top, 'realm plaque sets top');
    assert.ok(Number(top[1]) <= 80, `realm plaque top ${top[1]}px is in the top-left HUD`);
  }
  assert.match(polish, /#app\[data-view="adventure"\] #scene-ui\.game-status\.adventure-town \{ left: 78px; width: min\(340px, calc\(100vw - 96px\)\);/);
  assert.match(polish, /#app\[data-view="adventure"\] #scene-ui\.game-status\.adventure-town \{ left: 72px; top: 58px; width: min\(340px, calc\(100vw - 90px\)\);/);
});

function iconShape(d) {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g);
  if (!tokens) return { area: 0, solid: false };
  let i = 0;
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  let area = 0;
  let solid = false;
  let points = [];
  const read = () => {
    const value = Number(tokens[i]);
    if (!Number.isFinite(value)) throw new Error(`path number at ${i}`);
    i += 1;
    return value;
  };
  const add = (px, py) => {
    points.push([px, py]);
    x = px;
    y = py;
  };
  const flush = () => {
    if (points.length >= 3) {
      let signed = 0;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (let k = 0; k < points.length; k += 1) {
        const [x1, y1] = points[k];
        const [x2, y2] = points[(k + 1) % points.length];
        signed += x1 * y2 - x2 * y1;
        minX = Math.min(minX, x1);
        minY = Math.min(minY, y1);
        maxX = Math.max(maxX, x1);
        maxY = Math.max(maxY, y1);
      }
      const sub = Math.abs(signed) / 2;
      area += sub;
      if (sub > 1 && maxX - minX > 1 && maxY - minY > 1) solid = true;
    }
    points = [];
  };
  while (i < tokens.length) {
    const cmd = tokens[i];
    i += 1;
    if (cmd === 'M' || cmd === 'm') {
      flush();
      const nx = cmd === 'm' ? x + read() : read();
      const ny = cmd === 'm' ? y + read() : read();
      sx = nx;
      sy = ny;
      add(nx, ny);
    } else if (cmd === 'L' || cmd === 'l') {
      add(cmd === 'l' ? x + read() : read(), cmd === 'l' ? y + read() : read());
    } else if (cmd === 'H' || cmd === 'h') {
      add(cmd === 'h' ? x + read() : read(), y);
    } else if (cmd === 'V' || cmd === 'v') {
      add(x, cmd === 'v' ? y + read() : read());
    } else if (cmd === 'A' || cmd === 'a') {
      const rx = read();
      const ry = read();
      read();
      read();
      read();
      const nx = cmd === 'a' ? x + read() : read();
      const ny = cmd === 'a' ? y + read() : read();
      const dx = nx - x;
      const dy = ny - y;
      const len = Math.hypot(dx, dy) || 1;
      const bulge = Math.max(rx, ry);
      add(x + dx / 2 - (dy / len) * bulge, y + dy / 2 + (dx / len) * bulge);
      add(nx, ny);
    } else if (cmd === 'Z' || cmd === 'z') {
      add(sx, sy);
      flush();
    } else {
      throw new Error(`unsupported icon command ${cmd}`);
    }
  }
  flush();
  return { area, solid };
}

function closedStroke(d) {
  const flat = d.replace(/\s+/g, ' ').replace(/\s*[Zz]\b/g, '').trim();
  return flat === 'M5 12 H19' || flat === 'M5 12 H19 M12 5 V19' || !iconShape(d).solid;
}

function glyphFills(source) {
  const glyph = glyphElement(source);
  return [...glyph.matchAll(/setAttribute\(\s*['"]fill['"]\s*,\s*['"]([^'"]+)['"]\s*\)/g)].map(match => match[1]);
}

function cssRules(css) {
  return [...css.matchAll(/([^{}@][^{]*)\{([^{}]*)\}/g)].map(match => ({ selector: match[1], body: match[2] }));
}

function iconFillNone(selector, body) {
  if (!/fill\s*:\s*none\b/.test(body)) return false;
  if (/\.plot\b|minimap-road|minimap-route/.test(selector)) return false;
  if (/\.glyph\b/.test(selector)) return true;
  return /\.adventure-(?:quick-action|quick-access|camera-controls)\b/.test(selector) && /\b(?:path|svg)\b/.test(selector);
}

function declaredLefts(body) {
  const lefts = [...body.matchAll(/(?:^|[;{])\s*left\s*:\s*([^;]+)/g)].map(match => match[1].trim());
  const inset = body.match(/(?:^|[;{])\s*inset\s*:\s*([^;]+)/);
  if (inset) {
    const parts = inset[1].trim().split(/\s+/);
    if (parts.length === 1 || parts.length === 4) lefts.push(parts.at(-1));
  }
  return lefts;
}

function realmLabel(campaignWorld, region) {
  const minimap = sliceBetween(main, 'function paintAdventureMinimap(', 'function showCombatResult(kind)');
  const assignment = minimap.match(/const realmTitle = ([\s\S]*?);/);
  const labels = [...minimap.matchAll(/label\.textContent\s*=\s*([^;]+);/g)];
  assert.ok(assignment, 'realmTitle assignment');
  assert.ok(labels.length, 'minimap label assignment');
  return new Function('campaignWorld', 'getRegionDefinition', 'state', `
    const realmTitle = (${assignment[1]});
    return (${labels.at(-1)[1]});
  `)(campaignWorld, () => region, { adventureWorldId: 'scorched-dunes' });
}

function callText(source, name) {
  const calls = [];
  let from = 0;
  while (from < source.length) {
    const start = source.indexOf(`${name}(`, from);
    if (start < 0) break;
    let depth = 0;
    let end = start + name.length;
    for (; end < source.length; end += 1) {
      if (source[end] === '(') depth += 1;
      else if (source[end] === ')') {
        depth -= 1;
        if (depth === 0) {
          end += 1;
          break;
        }
      }
    }
    calls.push(source.slice(start, end));
    from = end;
  }
  return calls;
}

function avoidSelectorList(flush) {
  const loopAt = flush.indexOf('for (const selector of ');
  assert.ok(loopAt >= 0, 'flushLabels loops over selectors');
  const bracket = flush.indexOf('[', loopAt);
  assert.ok(bracket >= 0, 'avoid list is an array');
  let depth = 0;
  let end = bracket;
  for (; end < flush.length; end += 1) {
    if (flush[end] === '[') depth += 1;
    else if (flush[end] === ']') {
      depth -= 1;
      if (depth === 0) {
        end += 1;
        break;
      }
    }
  }
  return [...flush.slice(bracket, end).matchAll(/['"]([^'"]+)['"]/g)].map(match => match[1]);
}

test('camera controls and Adventure quick actions use painted gameIconElement images and valid CSS', () => {
  const camera = sliceBetween(main, 'function paintAdventureCameraControls(host)', 'function paintTacticalHeroPlaque(host, battle)');
  const quick = sliceBetween(main, 'function paintAdventureQuickAccess(host)', 'function isAdventureReducedMotion()');
  for (const iconId of ['ui-zoom-out', 'ui-center-hero', 'ui-zoom-in']) {
    assert.ok(camera.includes(`'${iconId}'`) && GAME_UI_ICON_FILES[iconId], `camera uses valid painted icon ${iconId}`);
  }
  for (const iconId of ['ui-quests', 'ui-bag', 'ui-camp', 'ui-diplomacy', 'ui-places', 'ui-end-day']) {
    assert.ok(quick.includes(`'${iconId}'`) && GAME_UI_ICON_FILES[iconId], `quick access uses valid painted icon ${iconId}`);
  }
  assert.match(camera, /gameIconElement\(/);
  assert.match(quick, /gameIconElement\(/);
  assert.doesNotMatch(camera, /if\s*\(\s*false\s*\)/);
  assert.doesNotMatch(quick, /if\s*\(\s*false\s*\)/);
  assert.doesNotMatch(camera, /fill:\s*['"]none['"]/);
  assert.doesNotMatch(quick, /fill:\s*['"]none['"]/);
  for (const css of [polish, game]) {
    for (const rule of cssRules(css)) {
      assert.equal(iconFillNone(rule.selector, rule.body), false, rule.selector.trim());
    }
  }
});

test('minimap label follows a non-valley realm and an empty campaign title', () => {
  assert.equal(realmLabel({ title: 'Scorched Dunes' }, { title: 'VALLEY' }), 'Scorched Dunes');
  assert.notEqual(realmLabel({ title: 'Scorched Dunes' }, { title: 'VALLEY' }), 'VALLEY');
  assert.equal(realmLabel({ title: '' }, { title: 'Glass Fen' }), 'Glass Fen');
  assert.equal(realmLabel({}, { title: 'Glass Fen' }), 'Glass Fen');
  assert.equal(realmLabel(null, { title: 'Glass Fen' }), 'Glass Fen');
  for (const label of [
    realmLabel({ title: 'Scorched Dunes' }, { title: 'VALLEY' }),
    realmLabel({ title: '' }, { title: 'Glass Fen' }),
    realmLabel({}, { title: 'Glass Fen' }),
  ]) assert.notEqual(label, 'VALLEY');
});

test('an integrated map has a single guarded road-network call', () => {
  const definition = main.indexOf('function paintAdventureRoadNetwork(');
  const nextFunction = main.indexOf('\nfunction ', definition + 1);
  assert.ok(definition >= 0 && nextFunction > definition);
  const outside = main.slice(0, definition) + main.slice(nextFunction);
  assert.equal([...outside.matchAll(/paintAdventureRoadNetwork\s*\(/g)].length, 1);
  const adventure = sliceBetween(main, 'function adventure()', 'const classChoiceOpen');
  const calls = [...adventure.matchAll(/paintAdventureRoadNetwork\s*\(/g)];
  assert.equal(calls.length, 1);
  const before = adventure.slice(Math.max(0, calls[0].index - 240), calls[0].index);
  assert.match(before, /!\s*isIntegratedAdventureMap\(campaignWorld\)/);
  assert.doesNotMatch(adventure, /if\s*\(\s*isIntegratedAdventureMap\(campaignWorld\)\s*\)\s*paintAdventureRoadNetwork\s*\(/);
});

test('End Day stays off the dock, camp card, and over-budget route card', () => {
  const cards = sliceBetween(main, 'function paintAdventureMapCards()', 'function adventure()');
  const adventure = sliceBetween(main, 'function adventure()', 'const classChoiceOpen');
  const camp = sliceBetween(cards, 'if (adventureCampOpen)', 'if (adventurePlacesOpen)');
  const routeAt = cards.indexOf('if (travelPreview?.cells?.length)');
  assert.ok(routeAt >= 0, 'over-budget route card is present');
  const routeCard = cards.slice(routeAt);
  for (const surface of [camp, routeCard]) {
    assert.doesNotMatch(surface, /END_DAY|end-day|End Day|End day/);
  }
  for (const call of callText(adventure, 'dockIcon')) {
    assert.doesNotMatch(call, /END_DAY|end-day|End Day|End day/);
  }
  let choiceAt = 0;
  let choiceCount = 0;
  while (choiceAt < adventure.length) {
    const at = adventure.indexOf("'adventure-end-day'", choiceAt);
    if (at < 0) break;
    choiceCount += 1;
    const after = adventure.slice(at + "'adventure-end-day'".length);
    assert.match(after, /^\s*\)/, 'adventure End Day button is not passed to the dock');
    choiceAt = at + 1;
  }
  assert.equal(choiceCount, 1);
  const detail = sliceBetween(main, 'const detailActions = {', 'if (detailActions[view]');
  const adventureDock = detail.match(/adventure:\s*\[([\s\S]*?)\]/);
  assert.ok(adventureDock, 'adventure dock action is present');
  assert.doesNotMatch(adventureDock[1], /End Day|End day|END_DAY|end-day/);
});

test('flushLabels avoid list keeps every adventure chrome selector', () => {
  const flush = sliceBetween(main, 'function flushLabels()', 'function stackHealth(stack)');
  const listed = avoidSelectorList(flush);
  for (const selector of ['#nav', '#scene-ui', '.adventure-hero-panel', '.adventure-camera-controls', '.adventure-quick-access', '#adventure-minimap']) {
    assert.equal(listed.filter(item => item === selector).length, 1, selector);
  }
  assert.match(flush, /document\.querySelector\(selector\)/);
});

test('travel realm plaque does not use left 224px', () => {
  let checked = 0;
  for (const css of [polish, game]) {
    for (const rule of cssRules(css)) {
      const selector = rule.selector;
      if (!selector.includes('game-status') || !selector.includes('data-view="adventure"') || selector.includes('adventure-town')) continue;
      checked += 1;
      for (const value of declaredLefts(rule.body)) {
        assert.equal(/^224px\b/.test(value), false, `${selector.trim()} left ${value}`);
      }
    }
  }
  assert.ok(checked >= 2, 'desktop and compact travel plaque rules were checked');
});

test('guard aria separator is a middle dot, including the label helper', () => {
  assert.equal(
    adventureAnchorLabel({ kind: 'guard', creatureName: 'Marsh Stalker', level: 7, hovered: true, engaged: true }),
    'Lvl 7 · Marsh Stalker',
  );
  assert.equal(
    adventureAnchorLabel({ kind: 'guard', creatureName: 'Marsh Stalker', level: 1, hovered: false, engaged: false }),
    'Lvl 1 · Marsh Stalker',
  );
  const anchor = sliceBetween(main, 'function paintAdventureAnchor(', 'function appendAdventureCard(');
  const guardLabel = anchor.match(/const label = isGuard \? ([\s\S]*?) : `/);
  assert.ok(guardLabel, 'guard label expression is present');
  assert.match(guardLabel[1], /·/);
  assert.doesNotMatch(guardLabel[1], /\?/);
  assert.doesNotMatch(anchor, /threatLevel\}\s*\?\s*\$\{creatureName/);
});

test('ordinary route confirmation is a compact pill, not the large edge card', () => {
  const cards = sliceBetween(main, 'function paintAdventureMapCards()', 'function adventure()');
  const routeAt = cards.indexOf('if (travelPreview?.cells?.length)');
  assert.ok(routeAt >= 0, 'travel preview branch stays inside paintAdventureMapCards');
  const route = cards.slice(routeAt);
  assert.match(route, /adventure-route-pill/);
  assert.match(route, /'confirm-route'/);
  assert.match(route, /edge-confirm-route/);
  assert.match(route, /'Move'/);
  assert.match(route, /'Cross Bridge'/);
  assert.match(route, /No moves until dawn/);
  assert.match(route, /executeAdventureRouteMove\(\)/);
  assert.doesNotMatch(route, /appendAdventureCard\(/);
  assert.doesNotMatch(route, /adventure-edge-card/);
  const place = sliceBetween(main, 'function placeAdventureRoutePill(', 'function appendAdventureCard(');
  assert.match(place, /centerX/);
  assert.match(place, /centerY/);
  assert.match(place, /coversCenter/);
  const pillRule = polish.match(/button\.adventure-route-pill \{([^}]+)\}/);
  assert.ok(pillRule, 'route pill rule');
  assert.match(pillRule[1], /border-radius:\s*999px/);
  assert.match(pillRule[1], /max-width:\s*168px/);
  assert.match(pillRule[1], /position:\s*absolute/);
  assert.doesNotMatch(pillRule[1], /left:\s*50%/);
  assert.doesNotMatch(pillRule[1], /min\(380px/);
});

test('route preview still paints the current segment and a second confirm', () => {
  const adventure = sliceBetween(main, 'function adventure()', 'const classChoiceOpen');
  assert.match(adventure, /'data-route-segment': 'current'/);
  const markerAt = adventure.indexOf('adventure-route-destination-marker');
  assert.ok(markerAt >= 0, 'destination marker remains a confirm target');
  const marker = adventure.slice(markerAt, markerAt + 1200);
  assert.match(marker, /addEventListener\('click'/);
  assert.match(marker, /executeAdventureRouteMove\(\)/);
  const cards = sliceBetween(main, 'function paintAdventureMapCards()', 'function adventure()');
  const route = cards.slice(cards.indexOf('if (travelPreview?.cells?.length)'));
  assert.match(route, /executeAdventureRouteMove\(\)/);
  assert.match(main, /function commitOrPreviewAdventureRoute\(route, destination\)/);
});

test('return passage is a compact edge pill', () => {
  const cards = sliceBetween(main, 'function paintAdventureMapCards()', 'function adventure()');
  const start = cards.indexOf('prevRegionId');
  const end = cards.indexOf('if (travelPreview?.cells?.length)');
  assert.ok(start >= 0 && end > start, 'return passage sits ahead of the route pill');
  const passage = cards.slice(start, end);
  assert.match(passage, /adventure-edge-pill/);
  assert.match(passage, /button\(/);
  assert.match(passage, /edge-travel-prev/);
  assert.match(passage, /Return passage/);
  assert.doesNotMatch(passage, /appendAdventureCard\(/);
  assert.doesNotMatch(passage, /adventure-edge-card/);
  const rule = polish.match(/button\.adventure-edge-pill \{([^}]+)\}/);
  assert.ok(rule, 'edge pill rule');
  assert.match(rule[1], /border-radius:\s*999px/);
  assert.match(rule[1], /right:\s*16px/);
  assert.match(rule[1], /top:\s*64px/);
  assert.doesNotMatch(rule[1], /left:\s*50%/);
  assert.doesNotMatch(rule[1], /min\(380px/);
});

test('shrine, ruin, dwelling, and guard visits keep a keyboard card', () => {
  const card = sliceBetween(main, 'function appendAdventureCard(', 'function paintAdventureMapCards()');
  assert.match(card, /button\(/);
  assert.match(card, /adventure-edge-card/);
  const cards = sliceBetween(main, 'function paintAdventureMapCards()', 'function adventure()');
  const guard = sliceBetween(cards, 'if (adventure.pendingEncounter && !state.battle)', 'const reached');
  assert.match(guard, /appendAdventureCard\(/);
  assert.match(guard, /edge-begin-encounter/);
  const ruin = sliceBetween(cards, "reached?.id === 'ruin'", "reached.id === 'mill'");
  assert.match(ruin, /appendAdventureCard\(/);
  assert.match(ruin, /edge-claim-ruin/);
  const shrine = sliceBetween(cards, "reached?.id === 'shrine'", 'const dwelling');
  assert.match(shrine, /appendAdventureCard\(/);
  assert.match(shrine, /edge-study-wisdom|edge-claim-kno|edge-claim-xp|edge-shrine-skill|edge-study-skill/);
  const dwelling = sliceBetween(cards, "site.id === 'dwelling'", 'const cache');
  assert.match(dwelling, /appendAdventureCard\(/);
  assert.match(dwelling, /edge-claim-dwelling|edge-offer-dwelling/);
  const hostileAt = cards.indexOf('settlement.hostile');
  const homeAt = cards.indexOf('settlement.isHome');
  assert.ok(hostileAt >= 0 && homeAt > hostileAt, 'hostile stronghold card remains');
  const stronghold = cards.slice(hostileAt, homeAt);
  assert.match(stronghold, /appendAdventureCard\(/);
  assert.match(stronghold, /edge-assault/);
});

test('a travel preview still builds the compact pill when a site card is also shown', () => {
  const cards = sliceBetween(main, 'function paintAdventureMapCards()', 'function adventure()');
  const guard = sliceBetween(cards, 'if (adventure.pendingEncounter && !state.battle)', 'const reached');
  assert.match(guard, /return;/);
  assert.doesNotMatch(guard, /adventure-route-pill/);
  const sites = cards.slice(cards.indexOf('const reached'), cards.indexOf('if (travelPreview?.cells?.length)'));
  for (const marker of ["reached?.id === 'ruin'", "reached.id === 'mill'", "reached.id === 'outpost-fort'", "reached?.id === 'shrine'", "site.id === 'dwelling'", 'point.kind === \'cache\'', 'settlement.hostile', 'region?.exit']) {
    assert.ok(sites.includes(marker), marker);
  }
  assert.match(sites, /appendAdventureCard\(/);
  assert.doesNotMatch(sites, /^\s*return;/m);
  const route = cards.slice(cards.indexOf('if (travelPreview?.cells?.length)'));
  assert.match(route, /adventure-route-pill/);
  assert.match(route, /'confirm-route'/);
  assert.doesNotMatch(route, /appendAdventureCard\(/);
  assert.doesNotMatch(route, /adventure-edge-card/);
});

const SITE_CARD_MARKERS = [
  "reached?.id === 'ruin'",
  "reached.id === 'mill'",
  "reached.id === 'outpost-fort'",
  "reached?.id === 'shrine'",
  "site.id === 'dwelling'",
  'point.kind === \'cache\'',
  'settlement.hostile',
  'region?.exit',
];

function mapCardStatements() {
  return statementsIn(functionBody(main, 'paintAdventureMapCards'));
}

function pillStatement(stmts) {
  return stmts.find(stmt => /^if\s*\(\s*travelPreview\?\.cells\?\.length\s*\)/.test(stmt.text));
}

function expectCommit(invoke, name, input, expected) {
  const out = invoke(input);
  assert.equal(out.moved, expected.moved, name);
  if (expected.samePreview) assert.equal(out.travelPreview, input.travelPreview, `${name} keeps the preview`);
  if (expected.replaced) assert.notEqual(out.travelPreview, input.travelPreview, `${name} replaces the preview`);
  if (expected.places != null) assert.equal(out.adventurePlacesOpen, expected.places, `${name} places flag`);
  if (expected.camp != null) assert.equal(out.adventureCampOpen, expected.camp, `${name} camp flag`);
  if (expected.renders != null) assert.equal(out.renders, expected.renders, `${name} render`);
  if (expected.cost != null) assert.equal(out.travelPreview?.cost, expected.cost, `${name} cost`);
  if (Object.hasOwn(expected, 'destination')) assert.equal(out.travelPreview?.destination, expected.destination, `${name} destination`);
  if (expected.cells) assert.deepEqual(out.travelPreview?.cells, expected.cells, `${name} cells`);
  return out;
}

test('site, stronghold, cache, mill, and exit cards cannot return or else-out the route pill', () => {
  const stmts = mapCardStatements();
  const reached = stmts.find(stmt => stmt.text.includes('const reached'));
  const pill = pillStatement(stmts);
  assert.ok(reached, 'reached site binding stays in paintAdventureMapCards');
  assert.ok(pill, 'route pill stays a top-level if, not an else of a site card');
  assert.ok(pill.start > reached.end, 'route pill stays after the site cards');
  const span = stmts.filter(stmt => stmt.start >= reached.start && stmt.end <= pill.start).map(stmt => stmt.text).join('\n');
  for (const marker of SITE_CARD_MARKERS) assert.ok(span.includes(marker), `${marker} stays before the route pill`);
  const returns = returnKeywords(span);
  assert.deepEqual(returns, [], `site card returns before the route pill: ${returns[0]?.snippet || ''}`);
  for (const marker of SITE_CARD_MARKERS) {
    const owner = stmts.find(stmt => stmt.start >= reached.start && stmt.text.includes(marker));
    assert.ok(owner.end <= pill.start, `${marker} shares a branch with the route pill`);
    assert.equal(owner.text.includes('if (travelPreview?.cells?.length)'), false, marker);
  }
  assert.equal(pill.text.includes('appendAdventureCard('), false);
  assert.equal(pill.text.includes('adventure-edge-card'), false);
});

test('an unresolved guard returns from the card itself and does not fall through to the move pill', () => {
  const stmts = mapCardStatements();
  const guard = stmts.find(stmt => stmt.text.includes('adventure.pendingEncounter && !state.battle'));
  const pill = pillStatement(stmts);
  assert.ok(guard && pill && guard.end <= pill.start, 'guard card stays ahead of the route pill');
  assert.match(guard.text, /appendAdventureCard\(/);
  assert.match(guard.text, /edge-begin-encounter/);
  assert.doesNotMatch(guard.text, /adventure-route-pill/);
  const open = guard.text.indexOf('{');
  const body = guard.text.slice(open + 1, matchingBrace(guard.text, open));
  const guardStmts = statementsIn(body);
  const bare = guardStmts.filter(stmt => /^return\s*;?\s*$/.test(stmt.text.trim()));
  assert.equal(bare.length, 1, 'guard return must be the if-body statement, not a callback return');
  assert.equal(guardStmts.at(-1).text.trim(), 'return;');
  const callbackOnly = body.replace(/return\s*;/, '/* removed top-level return */');
  assert.equal(returnKeywords(callbackOnly).length, 0, 'Fight the guard callback must not be the only return');
});

test('ordinary move confirmation cannot be restyled into the bottom-center edge card', () => {
  const pill = pillStatement(mapCardStatements());
  assert.match(pill.text, /classList\.add\(\s*'adventure-route-pill'\s*\)/);
  assert.doesNotMatch(pill.text, /adventure-edge-card|appendAdventureCard\(/);
  const place = functionSource(main, 'placeAdventureRoutePill');
  assert.equal(place.includes('50%'), false, 'route pill anchor is not stage center');
  assert.equal(place.includes('style.bottom'), false, 'route pill anchor is not the bottom edge');
  assert.match(place, /style\.left/);
  assert.match(place, /style\.top/);
  for (const sheet of [polish, game]) {
    for (const rule of styleRules(sheet).filter(entry => entry.selector.includes('adventure-route-pill'))) {
      for (const decl of declarations(rule.body)) {
        if (decl.name === 'left') assert.doesNotMatch(decl.value, /50%/, rule.selector);
        if (decl.name === 'bottom' && decl.value !== 'auto') assert.fail(`${rule.selector} sets bottom ${decl.value}`);
        assert.equal(decl.value.includes('min(380px'), false, `${rule.selector} ${decl.name}`);
        if (decl.name === 'max-width') {
          const px = Number(decl.value.match(/(\d+(?:\.\d+)?)px/)?.[1]);
          assert.equal(Number.isFinite(px) && px <= 168, true, `${rule.selector} max-width ${decl.value}`);
        }
        if (decl.name === 'min-width') {
          const px = Number(decl.value.match(/(\d+(?:\.\d+)?)px/)?.[1]);
          assert.equal(!Number.isFinite(px) || px <= 48, true, `${rule.selector} min-width ${decl.value}`);
        }
        if (decl.name === 'border-radius') assert.match(decl.value, /999px/, rule.selector);
      }
    }
  }
  const base = styleRules(polish).find(rule => rule.selector.trim() === 'button.adventure-route-pill' && rule.body.includes('border-radius'));
  assert.ok(base, 'compact route pill rule');
  assert.match(base.body, /position:\s*absolute/);
  assert.match(base.body, /max-width:\s*168px/);
  assert.match(base.body, /border-radius:\s*999px/);
});

test('the route pill choice argument stays confirm-route when the move is legal', () => {
  const pill = pillStatement(mapCardStatements());
  const args = callArguments(pill.text, 'const pill = button');
  assert.ok(args && args.length >= 4, 'route pill is created with button()');
  assert.equal(args[2].replace(/\s+/g, ' '), 'false');
  assert.equal(args[3].replace(/\s+/g, ' '), "canMove ? 'confirm-route' : 'route-limit'");
  assert.match(args[1], /if\s*\(\s*canMove\s*\)\s*executeAdventureRouteMove\(\s*\)/);
  assert.match(pill.text, /classList\.add\(\s*'adventure-route-pill'\s*\)/);
  assert.doesNotMatch(pill.text, /dataset\.choice\s*=/);
  assert.doesNotMatch(pill.text, /setAttribute\(\s*'data-choice'/);
  assert.match(pill.text, /setAttribute\(\s*'data-edge-confirm-route'\s*,\s*'edge-confirm-route'\s*\)/);
});

test('return passage stays an enabled keyboard edge pill, not a blocking card', () => {
  const stmts = mapCardStatements();
  const passage = stmts.find(stmt => stmt.text.includes('edge-travel-prev'));
  const pill = pillStatement(stmts);
  assert.ok(passage && pill && passage.end <= pill.start, 'return passage stays ahead of the route pill');
  const args = callArguments(passage.text, 'const passage = button');
  assert.ok(args && args.length >= 4, 'return passage is a button()');
  assert.equal(args[0].replace(/\s+/g, ' '), "'Return passage'");
  assert.equal(args[2].replace(/\s+/g, ' '), 'false');
  assert.equal(args[3].replace(/\s+/g, ' '), "'edge-travel-prev'");
  assert.match(passage.text, /classList\.add\(\s*'adventure-edge-pill'\s*\)/);
  assert.match(passage.text, /host\.append\(\s*passage\s*\)/);
  assert.doesNotMatch(passage.text, /appendAdventureCard\(|adventure-edge-card|tabIndex|tabindex|aria-hidden|\.disabled\s*=|\.hidden\s*=|\binert\b/);
  for (const sheet of [polish, game]) {
    for (const rule of styleRules(sheet).filter(entry => entry.selector.includes('adventure-edge-pill'))) {
      const hiddenByContext = rule.selector.includes('panel-open') || rule.selector.includes(':not([data-view="adventure"])');
      for (const decl of declarations(rule.body)) {
        if (decl.name === 'left') assert.equal(decl.value, 'auto', rule.selector);
        if (decl.name === 'bottom' && decl.value !== 'auto') assert.fail(`${rule.selector} sets bottom ${decl.value}`);
        assert.equal(decl.value.includes('min(380px'), false, `${rule.selector} ${decl.name}`);
        if (decl.name === 'max-width') {
          const px = Number(decl.value.match(/(\d+(?:\.\d+)?)px/)?.[1]);
          assert.equal(Number.isFinite(px) && px <= 220, true, `${rule.selector} max-width ${decl.value}`);
        }
        if (decl.name === 'min-width') {
          const px = Number(decl.value.match(/(\d+(?:\.\d+)?)px/)?.[1]);
          assert.equal(!Number.isFinite(px) || px <= 48, true, `${rule.selector} min-width ${decl.value}`);
        }
        if (decl.name === 'border-radius') assert.match(decl.value, /999px/, rule.selector);
        if (!hiddenByContext && decl.name === 'display') assert.notEqual(decl.value, 'none', rule.selector);
        if (decl.name === 'pointer-events') assert.equal(decl.value, 'auto', rule.selector);
        if (decl.name === 'visibility') assert.notEqual(decl.value, 'hidden', rule.selector);
      }
    }
  }
  const base = styleRules(polish).find(rule => rule.selector.trim() === 'button.adventure-edge-pill' && rule.body.includes('pointer-events'));
  assert.ok(base, 'keyboard edge pill rule');
  assert.match(base.body, /top:\s*64px/);
  assert.match(base.body, /right:\s*16px/);
  assert.match(base.body, /left:\s*auto/);
  assert.match(base.body, /bottom:\s*auto/);
  assert.match(base.body, /border-radius:\s*999px/);
  assert.match(base.selector, /^button/);
});

test('site and guard actions stay keyboard buttons', () => {
  const cards = functionBody(main, 'paintAdventureMapCards');
  const cardFn = functionSource(main, 'appendAdventureCard');
  const buttonFn = functionSource(main, 'button');
  assert.match(cardFn, /for\s*\(\s*const action of actions\s*\)\s*card\.append\(\s*button\(\s*action\.label\s*,\s*action\.run\s*,\s*Boolean\(action\.disabled\)\s*,\s*action\.choice\s*,\s*false\s*\)\s*\)/);
  assert.match(buttonFn, /document\.createElement\(\s*'button'\s*\)/);
  assert.match(buttonFn, /node\.type\s*=\s*'button'/);
  assert.doesNotMatch(buttonFn, /tabIndex|tabindex|aria-hidden/);
  assert.doesNotMatch(buttonFn, /createElement\(\s*'(?:div|span|a)'\s*\)/);
  const choiceProps = [
    "choice: 'edge-begin-encounter'",
    "choice: 'edge-claim-ruin'",
    "choice: 'edge-study-wisdom'",
    "choice: 'edge-claim-kno'",
    "choice: 'edge-claim-xp'",
    'choice: `edge-shrine-skill:${id}`',
    "choice: 'edge-decline-shrine'",
    "choice: 'edge-study-skill'",
    "choice: 'edge-claim-dwelling'",
    'choice: `edge-offer-dwelling:${type}`',
    'choice: `edge-collect:${cache.id}`',
    "choice: 'edge-assault'",
    "choice: 'edge-travel-next'",
    "choice: 'edge-face-guardian'",
  ];
  for (const prop of choiceProps) {
    const at = cards.indexOf(prop);
    assert.ok(at >= 0, prop);
    const owner = mapCardStatements().find(stmt => stmt.text.includes(prop));
    assert.match(owner.text, /appendAdventureCard\(/, prop);
  }
  const guardAt = cards.indexOf("choice: 'edge-begin-encounter'");
  assert.doesNotMatch(cards.slice(guardAt - 180, guardAt + 40), /disabled/);
  for (const rule of styleRules(polish).filter(entry => entry.selector.includes('.adventure-edge-card button'))) {
    for (const decl of declarations(rule.body)) {
      if (decl.name === 'display') assert.notEqual(decl.value, 'none', rule.selector);
      if (decl.name === 'visibility') assert.notEqual(decl.value, 'hidden', rule.selector);
      if (decl.name === 'pointer-events') assert.notEqual(decl.value, 'none', rule.selector);
    }
  }
});

test('a second click on the same destination commits, including worst-case cells', () => {
  const commit = functionSource(main, 'commitOrPreviewAdventureRoute');
  assert.match(commit, /currentTarget\[0\]\s*===\s*target\[0\]\s*&&\s*currentTarget\[1\]\s*===\s*target\[1\]/);
  const executeAt = commit.indexOf('executeAdventureRouteMove()');
  const replaceAt = commit.indexOf('travelPreview = {');
  assert.ok(executeAt >= 0 && replaceAt > executeAt, 'same-cell commit returns before replacing the preview');
  const click = arrowBody(main, 'hit.onclick = event =>');
  assert.equal(click.includes('travelPreview'), false, 'cell click must not ignore the destination already previewed');
  assert.match(click, /commitOrPreviewAdventureRoute\(\s*routeTo\(\s*map\s*,\s*committed\s*,\s*\[\s*x\s*,\s*y\s*\]\s*\)\s*\)/);

  const invoke = bindCommit(main, canConfirmRoute);
  const kept = { moved: 1, samePreview: true, places: true, camp: true, renders: 0 };
  const refreshed = { moved: 0, replaced: true, places: false, camp: false, renders: 1 };
  const ignored = { moved: 0, samePreview: true, places: true, camp: true, renders: 0 };

  const same = { cells: [[2, 3]], cost: 1, path: [[2, 3]], destination: 'Mill' };
  expectCommit(invoke, 'same cell exact moves', { route: { cells: [[2, 3]], cost: 1 }, destination: 'Mill', travelPreview: same, moves: 1 }, kept);
  expectCommit(invoke, 'route cost is ignored when the preview is affordable', {
    route: { cells: [[1, 1], [2, 3]], cost: 999 },
    destination: 'Shrine',
    travelPreview: same,
    moves: 1,
  }, kept);
  expectCommit(invoke, 'unaffordable preview does not commit even if the new route is cheap', {
    route: { cells: [[2, 3]], cost: 1 },
    travelPreview: { cells: [[2, 3]], cost: 9, path: [[2, 3]] },
    moves: 3,
  }, { ...refreshed, cost: 1 });
  expectCommit(invoke, 'cost equal to moves', {
    route: { cells: [[4, 5]], cost: 4 },
    travelPreview: { cells: [[4, 5]], cost: 4, path: [[4, 5]] },
    moves: 4,
  }, kept);
  expectCommit(invoke, 'one move short', {
    route: { cells: [[4, 5]], cost: 4 },
    travelPreview: { cells: [[4, 5]], cost: 4, path: [[4, 5]] },
    moves: 3,
  }, refreshed);
  expectCommit(invoke, 'zero-cost step', {
    route: { cells: [[1, 1]], cost: 0 },
    travelPreview: { cells: [[1, 1]], cost: 0, path: [[1, 1]] },
    moves: 0,
  }, kept);
  expectCommit(invoke, 'fractional cost', {
    route: { cells: [[1, 1]], cost: 1.5 },
    travelPreview: { cells: [[1, 1]], cost: 1.5, path: [[1, 1]] },
    moves: 5,
  }, refreshed);
  expectCommit(invoke, 'negative cost', {
    route: { cells: [[1, 1]], cost: -1 },
    travelPreview: { cells: [[1, 1]], cost: -1, path: [[1, 1]] },
    moves: 5,
  }, refreshed);
  expectCommit(invoke, 'infinite cost', {
    route: { cells: [[1, 1]], cost: Number.POSITIVE_INFINITY },
    travelPreview: { cells: [[1, 1]], cost: Number.POSITIVE_INFINITY, path: [[1, 1]] },
    moves: 5,
  }, refreshed);
  expectCommit(invoke, 'fractional moves', {
    route: { cells: [[1, 1]], cost: 1 },
    travelPreview: { cells: [[1, 1]], cost: 1, path: [[1, 1]] },
    moves: 1.5,
  }, refreshed);
  expectCommit(invoke, 'null moves', {
    route: { cells: [[1, 1]], cost: 1 },
    travelPreview: { cells: [[1, 1]], cost: 1, path: [[1, 1]] },
    moves: null,
  }, refreshed);
  expectCommit(invoke, 'string coordinates do not match numbers', {
    route: { cells: [['2', '3']], cost: 1 },
    travelPreview: { cells: [[2, 3]], cost: 1, path: [[2, 3]] },
    moves: 4,
  }, refreshed);
  expectCommit(invoke, 'matching string coordinates', {
    route: { cells: [['2', '3']], cost: 1 },
    travelPreview: { cells: [['2', '3']], cost: 1, path: [['2', '3']] },
    moves: 4,
  }, kept);
  expectCommit(invoke, 'NaN does not match NaN', {
    route: { cells: [[Number.NaN, 1]], cost: 1 },
    travelPreview: { cells: [[Number.NaN, 1]], cost: 1, path: [[Number.NaN, 1]] },
    moves: 5,
  }, refreshed);
  expectCommit(invoke, 'negative coordinates', {
    route: { cells: [[-3, -8]], cost: 2 },
    travelPreview: { cells: [[-3, -8]], cost: 2, path: [[-3, -8]] },
    moves: 2,
  }, kept);
  expectCommit(invoke, 'negative zero matches zero', {
    route: { cells: [[0, 0]], cost: 1 },
    travelPreview: { cells: [[-0, 0]], cost: 1, path: [[-0, 0]] },
    moves: 1,
  }, kept);
  expectCommit(invoke, 'large coordinates', {
    route: { cells: [[1e6, 1e6]], cost: 1 },
    travelPreview: { cells: [[1e6, 1e6]], cost: 1, path: [[1e6, 1e6]] },
    moves: 8,
  }, kept);
  expectCommit(invoke, 'max safe integer boundary', {
    route: { cells: [[7, 7]], cost: Number.MAX_SAFE_INTEGER },
    travelPreview: { cells: [[7, 7]], cost: Number.MAX_SAFE_INTEGER, path: [[7, 7]] },
    moves: Number.MAX_SAFE_INTEGER,
  }, kept);
  expectCommit(invoke, 'one below max safe integer', {
    route: { cells: [[7, 7]], cost: Number.MAX_SAFE_INTEGER },
    travelPreview: { cells: [[7, 7]], cost: Number.MAX_SAFE_INTEGER, path: [[7, 7]] },
    moves: Number.MAX_SAFE_INTEGER - 1,
  }, refreshed);
  expectCommit(invoke, 'extra cell component still matches x and y', {
    route: { cells: [[5, 6, 9]], cost: 1 },
    travelPreview: { cells: [[5, 6, 1]], cost: 1, path: [[5, 6, 1]] },
    moves: 2,
  }, kept);
  expectCommit(invoke, 'same x different y', {
    route: { cells: [[2, 9]], cost: 1 },
    travelPreview: { cells: [[2, 3]], cost: 1, path: [[2, 3]] },
    moves: 4,
  }, refreshed);
  expectCommit(invoke, 'same y different x', {
    route: { cells: [[8, 3]], cost: 1 },
    travelPreview: { cells: [[2, 3]], cost: 1, path: [[2, 3]] },
    moves: 4,
  }, refreshed);
  expectCommit(invoke, 'swapped coordinates', {
    route: { cells: [[3, 2]], cost: 1 },
    travelPreview: { cells: [[2, 3]], cost: 1, path: [[2, 3]] },
    moves: 4,
  }, refreshed);
  expectCommit(invoke, 'float identity', {
    route: { cells: [[1.0, 2.0]], cost: 1 },
    travelPreview: { cells: [[1, 2]], cost: 1, path: [[1, 2]] },
    moves: 1,
  }, kept);
  expectCommit(invoke, 'float mismatch', {
    route: { cells: [[1.0000001, 2]], cost: 1 },
    travelPreview: { cells: [[1, 2]], cost: 1, path: [[1, 2]] },
    moves: 1,
  }, refreshed);
  expectCommit(invoke, 'different labels still commit', {
    route: { cells: [[4, 4]], cost: 50 },
    destination: 'Shrine',
    travelPreview: { cells: [[9, 9], [4, 4]], cost: 2, path: [[9, 9], [4, 4]], destination: 'Mill' },
    moves: 2,
  }, kept);
  expectCommit(invoke, 'first click only previews', {
    route: { cells: [[8, 1]], cost: 2 },
    destination: 'Cache',
    travelPreview: null,
    moves: 5,
  }, { moved: 0, places: false, camp: false, renders: 1, cost: 2, destination: 'Cache', cells: [[8, 1]] });
  expectCommit(invoke, 'omitted destination label', {
    route: { cells: [[8, 1]], cost: 2 },
    travelPreview: null,
    moves: 5,
  }, { moved: 0, places: false, renders: 1, destination: undefined, cells: [[8, 1]] });
  expectCommit(invoke, 'empty preview cells', {
    route: { cells: [[1, 2]], cost: 1 },
    travelPreview: { cells: [], cost: 1, path: [] },
    moves: 3,
  }, refreshed);
  expectCommit(invoke, 'travel motion blocks the second click', {
    route: { cells: [[2, 3]], cost: 1 },
    travelPreview: same,
    travelMotion: { started: 1 },
    moves: 5,
  }, ignored);
  expectCommit(invoke, 'falsy travel motion still commits', {
    route: { cells: [[2, 3]], cost: 1 },
    travelPreview: same,
    travelMotion: 0,
    moves: 1,
  }, kept);
  expectCommit(invoke, 'null route', {
    route: null,
    travelPreview: same,
    moves: 5,
  }, ignored);
  expectCommit(invoke, 'empty route', {
    route: { cells: [] },
    travelPreview: same,
    moves: 5,
  }, ignored);
  expectCommit(invoke, 'missing cells', {
    route: {},
    travelPreview: same,
    moves: 5,
  }, ignored);

  const blocked = runCellClick(main, canConfirmRoute, {
    open: false,
    committed: [0, 0],
    x: 4,
    y: 5,
    moves: 5,
    travelPreview: same,
    route: { cells: [[4, 5]], cost: 1 },
  });
  assert.deepEqual(blocked.said, ['Blocked terrain']);
  assert.equal(blocked.moved, 0);
  assert.equal(blocked.travelPreview, same);

  const heroCell = runCellClick(main, canConfirmRoute, {
    open: true,
    committed: [0, 0],
    x: 0,
    y: 0,
    moves: 5,
    travelPreview: { cells: [[0, 0]], cost: 1, path: [[0, 0]] },
    route: { cells: [[0, 0]], cost: 1 },
  });
  assert.equal(heroCell.moved, 0, 'clicking the hero cell is not a second-click commit');
  assert.equal(heroCell.renders, 0);

  const second = runCellClick(main, canConfirmRoute, {
    open: true,
    committed: [0, 0],
    x: 4,
    y: 5,
    moves: 1,
    travelPreview: { cells: [[4, 5]], cost: 1, path: [[4, 5]], destination: 'Ruin' },
    route: { cells: [[4, 5]], cost: 99 },
  });
  assert.equal(second.moved, 1, 'second click on the previewed cell commits');
  assert.equal(second.travelPreview.destination, 'Ruin');
  assert.equal(second.adventurePlacesOpen, true, 'second click returns before clearing places');

  const otherCell = runCellClick(main, canConfirmRoute, {
    open: true,
    committed: [0, 0],
    x: 8,
    y: 2,
    moves: 5,
    travelPreview: { cells: [[4, 5]], cost: 1, path: [[4, 5]] },
    route: { cells: [[8, 2]], cost: 2 },
  });
  assert.equal(otherCell.moved, 0);
  assert.deepEqual(otherCell.travelPreview.cells, [[8, 2]]);

  const freeStep = runCellClick(main, canConfirmRoute, {
    open: true,
    committed: [1, 1],
    x: 6,
    y: 6,
    moves: 0,
    travelPreview: { cells: [[6, 6]], cost: 0, path: [[6, 6]] },
    route: { cells: [[6, 6]], cost: 0 },
  });
  assert.equal(freeStep.moved, 1, 'zero-cost second click still commits');

  const broke = runCellClick(main, canConfirmRoute, {
    open: true,
    committed: [0, 0],
    x: 4,
    y: 5,
    moves: 0,
    travelPreview: { cells: [[4, 5]], cost: 1, path: [[4, 5]] },
    route: { cells: [[4, 5]], cost: 1 },
  });
  assert.equal(broke.moved, 0, 'second click without moves does not commit');
  assert.equal(broke.renders, 1);
});

test('M3 adventure frames stay live while idle and while traveling without rebuilding #world every frame', () => {
  const live = functionBody(main, 'paintLiveWorld');
  assert.doesNotMatch(live, /view === 'adventure' && !travelMotion/, 'idle adventure must not return before the live frame work');
  assert.doesNotMatch(live, /replaceChildren/, 'paintLiveWorld must never call replaceChildren() on any live view');
  assert.match(live, /if \(view === 'hero' \|\| view === 'army'\) return;/);
  const advStart = live.indexOf("if (view === 'adventure')");
  assert.ok(advStart >= 0, 'paintLiveWorld handles adventure');
  const advClose = matchingBrace(live, live.indexOf('{', advStart));
  const adventureFrame = live.slice(advStart, advClose + 1);
  assert.match(adventureFrame, /if \(adventureStaticDirty\(\)\) render\(\)/);
  assert.match(adventureFrame, /stepAdventureMotion\(\)/);
  assert.match(adventureFrame, /return;/);
  assert.match(live, /stepKingdomWorkersInPlace/);
  assert.match(live, /stepTacticalMotionInPlace/);
  assert.match(live, /stepDefenseInPlace/);

  const frame = arrowBody(main, 'onFrame:');
  assert.doesNotMatch(frame, /replaceChildren/, 'the animation frame callback must not rebuild #world');
  assert.match(frame, /if \(!sample\.paused\) paintLiveWorld\(\)/);
  const gateAt = frame.indexOf('if (!adventureMotionPaused())');
  assert.ok(gateAt >= 0, 'frame loop gates adventure fx on the pause check');
  const open = frame.indexOf('{', gateAt);
  const close = matchingBrace(frame, open);
  const running = frame.slice(open + 1, close);
  assert.match(running, /if \(view === 'adventure'\) renderAdventureFx\(sample\.dt\)/);
  assert.equal(frame.indexOf('renderAdventureFx(', close), -1, 'adventure-fx render must not run while motion is paused');

  const step = functionBody(main, 'stepAdventureMotion');
  assert.match(step, /travelMotion/);
  assert.match(step, /setTranslate/);
  assert.doesNotMatch(step, /replaceChildren|=>|\bnew\b/);

  const fx = fs.readFileSync(new URL('../src/client/adventure-fx.js', import.meta.url), 'utf8');
  const fxRender = functionBody(fx, 'render');
  assert.match(fx, /export function render\(dt\)/);
  assert.doesNotMatch(fxRender, /=>|\bnew\b|\bfunction\b|\[/, 'the fx hot loop must not allocate a collection, closure, or instance');
  assert.match(main, /import \{[^}]*\brender as renderAdventureFx\b[^}]*\} from '\.\/adventure-fx\.js'/);
});

test('M3 motion pauses for reduced motion, a hidden document, an open menu, and a non-adventure view', () => {
  const gate = functionBody(main, 'adventureMotionPaused');
  assert.match(gate, /state\?\.settings\?\.reducedMotion/);
  assert.match(gate, /prefersReducedMotion\(\)/);
  const reducedAt = main.indexOf('const reducedMotionMedia');
  assert.ok(reducedAt >= 0, 'reduced motion media query is cached once, not allocated per frame');
  assert.match(main.slice(reducedAt, reducedAt + 160), /prefers-reduced-motion/);
  assert.match(gate, /document\.hidden/);
  assert.match(gate, /menuSheet/);
  assert.match(gate, /view !== 'adventure'/);
  assert.match(gate, /suspended/);
  assert.match(gate, /view === 'defense'/);
  const pausedAt = main.indexOf('paused:');
  const paused = main.slice(pausedAt, main.indexOf('onFrame:', pausedAt));
  assert.match(paused, /suspended/);
  assert.match(paused, /document\.hidden/);
  assert.match(paused, /menuSheet/);
  assert.match(paused, /reducedMotion/);
  assert.match(paused, /prefersReducedMotion\(\)/);
  assert.match(paused, /defense/);
});

test('M3 one-second tick does not clear an unchanged adventure world while idle or traveling', () => {
  const tick = arrowBody(main, 'timer = setInterval');
  const refreshAt = tick.indexOf('now - uiAt >= 1000');
  assert.ok(refreshAt >= 0, 'the lifecycle timer still has a one-second UI refresh');
  const open = tick.indexOf('{', refreshAt);
  const close = matchingBrace(tick, open);
  const refresh = tick.slice(open + 1, close);
  assert.match(refresh, /if \(view === 'adventure'\)\s*\{\s*if \(adventureStaticDirty\(\)\) render\(\);\s*else resources\(\);/);
  assert.match(refresh, /else if \(stateTransition\)\s*\{\s*render\(\);/);
  assert.match(refresh, /updateBuildTimersInPlace/);
  const stripped = refresh
    .replace(/if \(adventureStaticDirty\(\)\) render\(\);/, '')
    .replace(/else if \(stateTransition\)\s*\{\s*render\(\);\s*\}/, '');
  assert.doesNotMatch(stripped, /\brender\(\)|clearWorld\(\)|\$\('world'\)\.replaceChildren\(\)/, 'an unchanged idle or travel second must not clear #world or re-render');
  assert.doesNotMatch(refresh, /travelMotion/, 'the skip covers travel as well as idle');
});

test('M3 mounts a non-interactive adventure fx canvas above the terrain and sized to the frame', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const frameAt = html.indexOf('<div id="frame">');
  const frame = html.slice(frameAt, html.indexOf('</div>', frameAt));
  assert.match(frame, /<canvas id="adventure-fx" aria-hidden="true"><\/canvas>\s*<img id="terrain"/);
  assert.match(polish, /#adventure-fx \{[^}]*position:\s*absolute;[^}]*width:\s*100%;[^}]*height:\s*100%;[^}]*pointer-events:\s*none;/);
});

test('adversarial one-second timer does not replaceChildren #world on an unchanged idle or travel frame', () => {
  const result = runUnchangedTimer(main);
  for (const name of ['idle', 'travel', 'emptyPreview']) {
    const row = result[name];
    assert.equal(row.worldClears, 0, `${name} one-second tick replaceChildren #world`);
    assert.equal(row.renders, 0, `${name} one-second tick rebuilds the adventure SVG`);
    assert.equal(row.resources, 1, `${name} one-second tick did not reach the unchanged adventure branch`);
  }
  assert.equal(result.explored.renders, 1, 'a changed exploration set still refreshes');
  assert.equal(result.explored.worldClears, 0, 'the timer itself does not replaceChildren #world when exploration changes');
  assert.equal(result.explored.resources, 0);
});

test('adversarial paintLiveWorld keeps doing live work while adventure is idle', () => {
  const result = runIdlePaint(main);
  for (const row of result.idle) {
    assert.equal(row.step, 1, `idle travelMotion ${String(row.travelMotion)} returned before stepAdventureMotion`);
    assert.equal(row.renders, 0, `unchanged idle travelMotion ${String(row.travelMotion)} rebuilt the SVG`);
    assert.equal(row.worldClears, 0, `unchanged idle travelMotion ${String(row.travelMotion)} replaceChildren #world`);
  }
  assert.equal(result.dirtyIdle.dirty, true);
  assert.equal(result.dirtyIdle.step, 1, 'idle with a moved hero returned before the live frame work');
  assert.equal(result.dirtyIdle.renders, 1, 'idle with a moved hero skipped the dirty rebuild');
  assert.equal(result.dirtyIdle.worldClears, 0, 'idle adventure replaceChildren #world instead of render()');
  assert.equal(result.pausedIdle.step, 0);
  assert.equal(result.pausedIdle.renders, 0);
  assert.equal(result.pausedIdle.worldClears, 0);
});

test('adversarial animation frame does not rebuild an unchanged campaign, world, preview, or exploration', () => {
  const result = runUnchangedFrame(main);
  assert.equal(result.dirtyBefore, false, 'equal copies of campaign, world, route preview, and exploration were treated as dirty');
  assert.equal(result.frame.renders, 0, 'travel frame rebuilt the adventure SVG while the stamp was unchanged');
  assert.equal(result.frame.worldClears, 0, 'travel frame replaceChildren #world while the stamp was unchanged');
  assert.equal(result.frame.fx, 1);
  assert.ok(result.frame.translates.length >= 1, 'unchanged travel frame did not update the hero transform');
  assert.equal(result.idleFrame.renders, 0, 'idle frame rebuilt the adventure SVG while the stamp was unchanged');
  assert.equal(result.idleFrame.worldClears, 0);
  assert.equal(result.idleFrame.step, 1, 'idle frame returned before stepAdventureMotion');
  assert.equal(result.idleFrame.fx, 1);
  assert.deepEqual(result.idleFrame.fxDt, [0]);
});

test('adversarial travel updates the same hero transform in place', () => {
  const rows = Object.fromEntries(runTravelSteps(main).map(row => [row.name, row]));
  const expectHeld = (name, x, y) => {
    const row = rows[name];
    assert.equal(row.cleared, false, `${name} ended travel instead of moving in place`);
    assert.equal(row.microtasks, 0, `${name} scheduled a rebuild mid-travel`);
    assert.equal(row.renders, 0, `${name} rebuilt the SVG mid-travel`);
    assert.equal(row.worldClears, 0, `${name} replaceChildren #world mid-travel`);
    assert.equal(row.targetIsHero, true, `${name} did not setTranslate on the existing hero transform`);
    assert.deepEqual(row.translates, [{ x, y }]);
    assert.equal(row.paintRenders, 0, `${name} paint rebuilt the SVG`);
    assert.equal(row.paintClears, 0, `${name} paint replaceChildren #world`);
    assert.deepEqual(row.paintTranslates, [{ x, y }]);
  };
  expectHeld('skew-vertical', -3.5, 3.25);
  expectHeld('backward-scale', 14, -8);
  expectHeld('held-at-start', 0, 0);
  expectHeld('single-cell', 7.5, 3.5);
  expectHeld('eight-cell', 4, 0.5);
  expectHeld('infinite-duration', 2.5, 4.5);
  const edge = rows['almost-complete'];
  assert.equal(edge.cleared, false, 'u just below 1 cleared travel and rebuilt');
  assert.equal(edge.microtasks, 0);
  assert.equal(edge.renders, 0);
  assert.equal(edge.worldClears, 0);
  assert.equal(edge.targetIsHero, true);
  assert.equal(edge.translates.length, 1);
  assert.ok(edge.translates[0].x > 3, 'near-complete travel did not advance the hero transform');
  assert.equal(edge.translates[0].y, 0.5);
  assert.equal(edge.paintRenders, 0);
  assert.equal(edge.paintClears, 0);
});

test('adversarial pause gate includes reduced motion, a hidden document, an open menu, and every non-adventure view', () => {
  for (const row of runPauseMatrix(main)) {
    assert.equal(row.error, null, `${row.name} threw ${row.error}`);
    assert.equal(Boolean(row.paused), row.expectPause, row.name);
  }
});

test('adversarial adventure-fx render stays inside the motion pause gate', () => {
  const sites = fxCallSites(main);
  assert.equal(sites.length, 1);
  assert.equal(sites[0].insidePauseGate, true, 'adventure-fx render still runs while motion is paused');
  const result = runFxPause(main);
  for (const row of result.paused) {
    assert.equal(row.fx, 0, `${row.name} still rendered adventure-fx while motion was paused`);
  }
  assert.equal(result.running.fx, 1);
  assert.deepEqual(result.running.fxDt, [0.5]);
  assert.equal(result.runningDtZero.fx, 1, 'fx render followed sample.paused instead of the motion gate');
  assert.deepEqual(result.runningDtZero.fxDt, [0]);
});

test('adversarial hot adventure frame path allocates no array, object, or closure', () => {
  assert.ok(allocationHits('const a = [1];').some(hit => hit.kind === 'array'));
  assert.ok(allocationHits('const a = { x: 1 };').some(hit => hit.kind === 'object'));
  assert.ok(allocationHits('const a = () => 1;').some(hit => hit.kind === 'arrow'));
  assert.ok(allocationHits('const a = new Map();').some(hit => hit.kind === 'new'));
  assert.ok(allocationHits('const a = function () { return 1; };').some(hit => hit.kind === 'function'));
  assert.ok(allocationHits('const a = items.slice();').some(hit => hit.kind === 'method'));
  assert.equal(allocationHits('const a = points[index + 1];').length, 0);
  assert.equal(allocationHits('if (x) { return y; }').length, 0);
  assert.equal(allocationHits('const [a, b] = pair;').length, 0);
  assert.equal(allocationHits('// [1]\nconst a = points[0];').length, 0);
  assert.equal(allocationHits('const a = " [ { => ";').length, 0);
  const paths = hotPathSources(main, fxSource, motionSource);
  for (const [name, source] of Object.entries(paths)) {
    const hits = allocationHits(source);
    assert.deepEqual(hits, [], `${name} allocates ${hits.map(hit => `${hit.kind} ${hit.snippet}`).join('; ')}`);
  }
});

test('adversarial canvas#adventure-fx exists outside comments and does not accept pointer events', () => {
  assert.equal(canvasAcceptance('<!-- <canvas id="adventure-fx"></canvas> -->', [game, polish]).found, false);
  const overridden = '<div id="frame"><canvas id="adventure-fx" aria-hidden="true"></canvas></div>';
  assert.equal(canvasAcceptance(overridden, ['#adventure-fx { pointer-events: none } #frame canvas { pointer-events: auto }']).pointerEvents, 'auto');
  const inline = '<div id="frame"><canvas id="adventure-fx" style="pointer-events: auto"></canvas></div>';
  assert.equal(canvasAcceptance(inline, ['#adventure-fx { pointer-events: none }']).pointerEvents, 'auto');
  const viewScoped = '<main id="app"><div id="frame"><canvas id="adventure-fx"></canvas></div></main>';
  const viewCss = '#adventure-fx { pointer-events: none } #app:not([data-view="adventure"]) #adventure-fx { pointer-events: auto }';
  assert.equal(canvasAcceptance(viewScoped, [viewCss], 'adventure').pointerEvents, 'none');
  assert.equal(canvasAcceptance(viewScoped, [viewCss], 'kingdom').pointerEvents, 'auto');
  for (const view of ['adventure', 'kingdom', 'tactical']) {
    const live = canvasAcceptance(htmlSource, [game, polish], view);
    assert.equal(live.found, true, 'index.html has no canvas#adventure-fx');
    assert.equal(live.pointerEvents, 'none', `canvas#adventure-fx accepts pointer events on the ${view} view`);
  }
});

test('M4 each of the twelve realms has a weather preset and different atmospheres do not share one', () => {
  const worlds = JSON.parse(fs.readFileSync(new URL('../src/data/adventure-worlds.json', import.meta.url), 'utf8'));
  const ids = worlds.map(world => world.id);
  assert.deepEqual(ADVENTURE_WEATHER_REALMS, ids);
  assert.equal(new Set(ids).size, 12);
  const sample = id => {
    const behavior = weatherBehavior(id);
    advanceParticle(weatherPresetIndex(id), 3, 40, 50, 1.25, 0.5);
    return behaviorKey(behavior, advancedX(), advancedY());
  };
  for (const id of ids) {
    const behavior = weatherBehavior(id);
    assert.ok(behavior && behavior.id, `${id} has no weather preset`);
    assert.equal(Number.isFinite(behavior.motion), true, `${id} preset has no motion`);
    assert.ok(behavior.count > 0, `${id} preset draws no particles`);
  }
  for (const [left, right] of SHARED_ATMOSPHERES) {
    assert.equal(weatherBehavior(left), weatherBehavior(right), `${left} and ${right} do not share one atmosphere`);
    assert.equal(sample(left), sample(right));
  }
  const seen = new Map();
  for (const id of DISTINCT_ATMOSPHERES) {
    const key = sample(id);
    assert.equal(seen.has(key), false, `${id} shares a weather preset with ${seen.get(key) || 'another realm'}`);
    seen.set(key, id);
  }
  assert.equal(weatherPresetIndex('astral-ridge'), weatherPresetIndex('astral-peaks'));
  assert.equal(weatherPresetIndex('blood-ash'), weatherPresetIndex('blood-moon'));
  const fallback = weatherPresetIndex('unknown-realm-zzz');
  assert.ok(fallback >= 0 && fallback < 10, 'an unknown id invented a new weather preset');
  assert.equal(ADVENTURE_WEATHER_REALMS.includes('unknown-realm-zzz'), false);
  const advance = functionBody(fxSource, 'advanceParticle');
  assert.match(advance, /MOTION\[/);
  assert.match(advance, /WIND\[/);
  assert.match(advance, /FALL\[/);
  assert.match(advance, /WOBBLE\[/);
  assert.match(advance, /RISE\[/);
  assert.match(functionBody(fxSource, 'paintParticle'), /SHAPE\[/);
  assert.match(functionBody(fxSource, 'paintParticle'), /SIZE\[/);
  assert.match(functionBody(fxSource, 'paintSecondary'), /SECOND\[/);
  assert.match(fxSource, /MOTION\[bi\] = row\.motion/);
  assert.match(functionBody(fxSource, 'stepWeather'), /advanceParticle\(/);
  assert.match(functionBody(fxSource, 'render'), /stepWeather\(/);
  assert.equal((fxSource.match(/\bstepWeather\s*\(/g) || []).length, 2);
});

test('M4 reduced motion stops weather and idle motion on guards, caches, shrines, gates, and banners', () => {
  const frame = arrowBody(main, 'onFrame:');
  const gateAt = frame.indexOf('if (!adventureMotionPaused())');
  const open = frame.indexOf('{', gateAt);
  const close = matchingBrace(frame, open);
  assert.match(frame.slice(open, close), /renderAdventureFx\(sample\.dt\)/);
  assert.equal(frame.indexOf('stepWeather('), -1, 'weather steps outside the adventure-fx render');
  assert.match(functionBody(main, 'adventureMotionPaused'), /reducedMotion/);
  assert.match(functionBody(main, 'adventureMotionPaused'), /prefersReducedMotion\(\)/);
  assert.match(main, /\$\('app'\)\.dataset\.reducedMotion = isAdventureReducedMotion\(\) \? 'on' : 'off'/);
  assert.match(main, /data-flyer': adventureMarkerFlies\(creature\)/);
  assert.match(main, /data-exit-seal': 'sealed'/);
  assert.match(main, /data-exit-portal': 'shimmer'/);
  assert.equal(main.includes('data-exit-barrier'), false, 'the gate graphic is a flat lock bar');
  assert.match(main, /class: isGuard \? 'adventure-enemy-marker'/);
  assert.match(main, /'adventure-resource-marker'/);
  assert.match(main, /data-player-banner/);
  assert.match(main, /'data-claimed': String\(claimed\)/);
  const rules = [...styleRules(polish), ...styleRules(game)];
  for (const hook of IDLE_HOOKS) {
    assert.equal(markerAnimation(rules, hook.selector, hook.name), true, `${hook.selector} has no ${hook.name} idle hook`);
    assert.equal(settingDisables(rules, hook.selector), true, `${hook.selector} keeps moving when the reduced-motion setting is on`);
    assert.equal(mediaDisables(polish, 'prefers-reduced-motion: reduce', hook.selector), true, `${hook.selector} keeps moving for prefers-reduced-motion`);
  }
});

const weatherApi = {
  weatherPresetIndex,
  weatherBehavior,
  advanceParticle,
  advancedX,
  advancedY,
};

test('adversarial every realm id in the world data keeps a weather preset', () => {
  const worlds = JSON.parse(fs.readFileSync(new URL('../src/data/adventure-worlds.json', import.meta.url), 'utf8'));
  const ids = worlds.map(world => world.id);
  assert.equal(ids.length, 12);
  assert.deepEqual(presetHoles([{ id: '' }, { id: '  ' }, { id: 'no-such-realm' }, {}], ADVENTURE_WEATHER_REALMS, weatherApi).map(hole => hole.reason), [
    'realm id has no weather preset',
    'realm id has no weather preset',
    'realm id has no weather preset',
    'realm id has no weather preset',
  ]);
  assert.deepEqual(presetHoles([{ id: 'grasslands' }], ADVENTURE_WEATHER_REALMS, weatherApi), []);
  assert.deepEqual(presetHoles(worlds, ADVENTURE_WEATHER_REALMS, weatherApi), []);
  const hostile = ['', ' ', '\n', '\0', 'TUNDRA', 'GRASSLANDS', 'astral', 'blood', 'jade', 'sunken', 'unknown-realm-zzz', 'x'.repeat(4096), 'grasslands\n', ' astral-peaks'];
  const probed = probePresetLookups(hostile, ids, ADVENTURE_WEATHER_REALMS, weatherApi);
  assert.deepEqual(probed.errors, []);
  assert.deepEqual(probed.holes, []);
  for (const id of ids) {
    const index = weatherPresetIndex(id);
    const behavior = weatherBehavior(id);
    assert.equal(Number.isInteger(index) && index >= 0, true, `${id} has no weather preset`);
    assert.ok(behavior && behavior.id, `${id} has no weather preset`);
    assert.equal(weatherPresetIndex(id), index, `${id} weather preset changed after a repeated lookup`);
  }
});

test('adversarial non-pair realms do not share particle behavior', () => {
  const worlds = JSON.parse(fs.readFileSync(new URL('../src/data/adventure-worlds.json', import.meta.url), 'utf8'));
  const ids = worlds.map(world => world.id);
  assert.equal(particleFingerprint('tundra', weatherApi), particleFingerprint('astral-peaks', weatherApi));
  assert.equal(particleFingerprint('desert-volcano', weatherApi), particleFingerprint('blood-moon', weatherApi));
  assert.notEqual(particleFingerprint('grasslands', weatherApi), particleFingerprint('tundra', weatherApi));
  assert.notEqual(particleFingerprint('desert-volcano', weatherApi), particleFingerprint('tundra', weatherApi));
  assert.notEqual(particleFingerprint('blood-moon', weatherApi), particleFingerprint('astral-peaks', weatherApi));
  const twins = particleTwins(ids, weatherApi);
  assert.deepEqual(twins, [], twins.map(pair => `${pair[0]} and ${pair[1]} share identical particle behavior`).join('; '));
});

test('adversarial reduced motion does not advance weather or idle motion', () => {
  const planted = `
    .adventure-enemy-marker image { animation: adventure-guard-idle 3.6s ease-in-out infinite; }
    #app[data-reduced-motion="on"] .adventure-enemy-marker image { animation: none; }
    #app[data-reduced-motion="on"] .adventure-enemy-marker image { animation: adventure-guard-idle 3.6s infinite; }
    @media (prefers-reduced-motion: reduce) {
      .adventure-enemy-marker image { animation: none; }
      .adventure-enemy-marker image { animation: adventure-guard-idle 3.6s infinite; }
    }
  `;
  const plantedRows = idleAdvanceReport([planted]);
  for (const scenario of ['setting', 'media', 'both']) {
    const guard = plantedRows.find(row => row.probe === 'guard' && row.scenario === scenario);
    assert.equal(guard.advances, true, `planted ${scenario} override was treated as stopped`);
    assert.equal(guard.name, 'adventure-guard-idle');
  }
  const liveSheets = idleAdvanceReport([game, polish]);
  for (const row of liveSheets) {
    if (row.scenario === 'live') {
      assert.equal(row.advances, true, `${row.probe} idle motion is missing (${row.name})`);
      assert.equal(row.name, row.expected, `${row.probe} idle motion is ${row.name}`);
    } else {
      assert.equal(row.advances, false, `${row.probe} still advances under reduced motion ${row.scenario} (${row.name} / ${row.play})`);
    }
  }
  const leaks = weatherFrameLeaks(main, [
    { name: 'adventure frame still runs weather', patch: {}, dt: 0.5, expectFx: 1 },
    { name: 'reducedMotion false', patch: { state: { settings: { reducedMotion: false }, defense: { paused: false }, buildJobs: [] } }, dt: 100, expectFx: 1 },
    { name: 'reducedMotion 0', patch: { state: { settings: { reducedMotion: 0 }, defense: { paused: false }, buildJobs: [] } }, dt: -1, expectFx: 1 },
    { name: 'media matches 0', patch: { media: { matches: 0 } }, dt: Number.MAX_VALUE, expectFx: 1 },
    { name: 'reducedMotion true', patch: { state: { settings: { reducedMotion: true }, defense: { paused: false }, buildJobs: [] } }, dt: 100, expectFx: 0 },
    { name: 'reducedMotion 1', patch: { state: { settings: { reducedMotion: 1 }, defense: { paused: false }, buildJobs: [] } }, dt: -50, expectFx: 0 },
    { name: 'reducedMotion on', patch: { state: { settings: { reducedMotion: 'on' }, defense: { paused: false }, buildJobs: [] } }, dt: Number.MAX_VALUE, expectFx: 0 },
    { name: 'reducedMotion yes', patch: { state: { settings: { reducedMotion: 'yes' }, defense: { paused: false }, buildJobs: [] } }, dt: 0, expectFx: 0 },
    { name: 'reducedMotion false-string', patch: { state: { settings: { reducedMotion: 'false' }, defense: { paused: false }, buildJobs: [] } }, dt: 100, expectFx: 0 },
    { name: 'reducedMotion array', patch: { state: { settings: { reducedMotion: [] }, defense: { paused: false }, buildJobs: [] } }, dt: 100, expectFx: 0 },
    { name: 'media matches true', patch: { media: { matches: true } }, dt: 100, expectFx: 0 },
    { name: 'media matches 1', patch: { media: { matches: 1 } }, dt: -1, expectFx: 0 },
    { name: 'media matches reduce', patch: { media: { matches: 'reduce' } }, dt: Number.MAX_VALUE, expectFx: 0 },
    { name: 'media matches object', patch: { media: { matches: {} } }, dt: 100, expectFx: 0 },
    { name: 'reduced setting and media together', patch: { state: { settings: { reducedMotion: true }, defense: { paused: false }, buildJobs: [] }, media: { matches: true } }, dt: 100, expectFx: 0 },
  ]);
  for (const row of leaks) {
    assert.equal(row.error, null, `${row.name} threw ${row.error}`);
    assert.equal(row.fx, row.expectFx, `${row.name} weather calls ${row.fx} dt ${JSON.stringify(row.fxDt)}`);
  }
});

test('adversarial a hidden tab, an open menu, or a non-adventure view does not run weather', () => {
  const viewNames = ['home', 'kingdom', 'tactical', 'defense', 'hero', 'army', 'story', 'forge', 'market', 'war', 'settings', '', ' ', 'Adventure', 'ADVENTURE', 'adventure ', ' adventure', 'adventures', null, undefined, 0, false];
  const cases = [
    { name: 'visible adventure menu closed', patch: {}, dt: 0.5, expectFx: 1 },
    { name: 'hidden 0', patch: { hidden: 0 }, dt: 100, expectFx: 1 },
    { name: 'menuSheet 0', patch: { menuSheet: 0 }, dt: 100, expectFx: 1 },
    { name: 'menuSheet empty string', patch: { menuSheet: '' }, dt: 100, expectFx: 1 },
    { name: 'document.hidden true', patch: { hidden: true }, dt: 100, expectFx: 0 },
    { name: 'document.hidden 1', patch: { hidden: 1 }, dt: -50, expectFx: 0 },
    { name: 'document.hidden string', patch: { hidden: 'hidden' }, dt: Number.MAX_VALUE, expectFx: 0 },
    { name: 'menuSheet true', patch: { menuSheet: true }, dt: 100, expectFx: 0 },
    { name: 'menuSheet open', patch: { menuSheet: 'open' }, dt: -1, expectFx: 0 },
    { name: 'menuSheet 1', patch: { menuSheet: 1 }, dt: Number.MAX_VALUE, expectFx: 0 },
    { name: 'menuSheet object', patch: { menuSheet: {} }, dt: 0, expectFx: 0 },
    { name: 'hidden tab and open menu on kingdom', patch: { hidden: true, menuSheet: 'open', view: 'kingdom' }, dt: 100, expectFx: 0 },
  ];
  for (const view of viewNames) {
    const label = view === null ? 'null' : view === undefined ? 'undefined' : JSON.stringify(view);
    cases.push({ name: `view ${label}`, patch: { view }, dt: 100, expectFx: 0 });
  }
  const leaks = weatherFrameLeaks(main, cases);
  for (const row of leaks) {
    assert.equal(row.error, null, `${row.name} threw ${row.error}`);
    assert.equal(row.fx, row.expectFx, `${row.name} still ran weather ${row.fx} time(s) dt ${JSON.stringify(row.fxDt)}`);
  }
});

test('adversarial active weather hot path allocates no array, object, or closure', () => {
  const planted = 'function stepWeather(dt) { const row = { x: 1 }; const items = [row]; const hop = () => items; }\nfunction render(dt) { stepWeather(dt); }\n';
  const plantedPath = weatherHotPath(planted);
  assert.ok(plantedPath.scanned.includes('stepWeather'));
  assert.ok(plantedPath.leaks.some(leak => leak.name === 'stepWeather' && leak.hits.some(hit => hit.kind === 'object')));
  assert.ok(plantedPath.leaks.some(leak => leak.name === 'stepWeather' && leak.hits.some(hit => hit.kind === 'array')));
  assert.ok(plantedPath.leaks.some(leak => leak.name === 'stepWeather' && leak.hits.some(hit => hit.kind === 'arrow')));
  const live = weatherHotPath(fxSource);
  for (const name of ['render', 'readRealm', 'bindRealm', 'presetForId', 'stepWeather', 'advanceParticle', 'paintParticle', 'paintSecondary']) {
    assert.equal(live.scanned.includes(name), true, `hot weather path skipped ${name}`);
  }
  assert.deepEqual(live.leaks, [], live.leaks.map(leak => `${leak.name} allocates ${leak.hits.map(hit => `${hit.kind} ${hit.snippet}`).join('; ')}`).join(' | '));
});

test('adversarial sealed gates keep a medallion and unlocked gates keep a portal', () => {
  const flatBar = `
    if (exitUnlocked) {
      exitGroup.append(element('ellipse', {
        rx: Math.max(12, fitted.width * 0.16), ry: Math.max(18, fitted.height * 0.22),
        fill: '#b9e6ff', stroke: '#f4fbff', 'data-exit-portal': 'shimmer',
      }));
    } else {
      // element('circle', { r: sealR, fill: '#8e1f2a', stroke: '#f3d48a', 'data-exit-seal': 'sealed' })
      exitGroup.append(element('rect', { width: 48, height: 4, fill: '#140e0b', 'data-exit-barrier': 'lock' }));
    }
  `;
  const noPortal = `
    if (exitUnlocked) {
      exitGroup.append(element('rect', { width: 48, height: 4, fill: '#111' }));
    } else {
      exitGroup.append(element('circle', { r: sealR, fill: '#8e1f2a', stroke: '#f3d48a', 'data-exit-seal': 'sealed' }));
    }
  `;
  const barred = gateTreatment(flatBar);
  assert.equal(barred.sealedOnlyFlatBar, true, 'a planted flat lock bar was accepted as a seal');
  assert.equal(barred.unlockedPortal, true);
  const bare = gateTreatment(noPortal);
  assert.equal(bare.unlockedPortal, false, 'a planted unlocked gate without a portal passed');
  assert.equal(bare.sealedOnlyFlatBar, false);
  const live = gateTreatment(main);
  assert.equal(live.sealedOnlyFlatBar, false, `a sealed gate is only a flat dark lock bar (${live.detail})`);
  assert.equal(live.unlockedPortal, true, 'an unlocked gate has no portal treatment');
});

test('M5 travel rounds corners and the hero eases in and out', () => {
  const points = [[0, 0], [4, 0], [4, 4]];
  const corner = travelSample(points, 0.5);
  assert.ok(cornerGap(corner, [4, 0]) > 0.15, 'travel sample sits on the sharp corner');
  const start = travelSample(points, 0);
  const end = travelSample(points, 1);
  assert.equal(start.x, 0.5);
  assert.equal(start.y, 0.5);
  assert.equal(end.x, 4.5);
  assert.equal(end.y, 4.5);
  assert.equal(travelSample([[0, 0], [2, 0]], 0.5).x, 1.5);
  assert.equal(travelSample([[2, 0], [1, 0]], 0.5).facing, 'sw');

  const vertical = [0.15, 0.4, 0.6, 0.85].map(u => travelSample([[1, 0], [1, 3], [1, 6]], u).facing);
  assert.equal(new Set(vertical).size, 1, 'facing flips along a vertical step');
  assert.equal(vertical[0], 'se');
  assert.equal(travelSample([[4, 0], [1, 0], [1, 4]], 0.25).facing, 'sw');
  assert.equal(travelSample([[4, 0], [1, 0], [1, 4]], 0.75).facing, 'se', 'a southward step after moving west uses dy');

  const windows = easeWindows(heroTravelEase);
  assert.ok(windows.start < windows.middle * 0.75, 'hero travel progress is linear at the start');
  assert.ok(windows.end < windows.middle * 0.75, 'hero travel progress is linear at the arrival');
  assert.equal(heroTravelEase(0), 0);
  assert.equal(heroTravelEase(1), 1);
  assert.equal(heroEaseWired(main), true, 'the adventure hero samples travel with the linear clock');

  const straight = [[0, 0], [10, 0]];
  const early = steppedHero(main, straight, 0.05, 1);
  const late = steppedHero(main, straight, 0.95, 1);
  assert.ok(early[0] < 0.5 + 10 * 0.05 - 0.05, 'the live hero progress is linear at the start');
  assert.ok(late[0] > 0.5 + 10 * 0.95 + 0.05, 'the live hero progress is linear at the arrival');
  const rounded = travelSample(points, heroTravelEase(0.5));
  const stepped = steppedHero(main, points, 0.5, 1);
  assert.ok(Math.abs(stepped[0] - rounded.x) < 1e-6, 'the live hero jumps to the sharp corner');
  assert.ok(Math.abs(stepped[1] - rounded.y) < 1e-6, 'the live hero jumps to the sharp corner');
  assert.equal(adventureTravelMotion(true, [0, 0], [[1, 0]], 0), null);
});

test('M5 mount gait stays continuous and the overland hero keeps its size', () => {
  const gait = gaitContinuity(mountGait);
  assert.ok(gait.maxStep < 8, 'mount gait snaps between poses');
  assert.ok(gait.poses > 8, 'mount gait uses a couple of fixed poses');
  const moving = mountGait(0.2, false);
  assert.equal(moving.length, 4);
  assert.ok(moving.some(angle => angle < 0));
  assert.ok(moving.some(angle => angle > 0));
  const stillA = mountGait(0.15, true);
  const stillB = mountGait(0.85, true);
  assert.deepEqual(stillA, stillB);
  assert.equal(stillA.every(angle => angle === 6), true, 'reduced mount gait still animates');
  const hero = heroCssHeight(1280, 720);
  assert.ok(hero >= 40 && hero <= 52, 'overland hero left the size band');
  assert.match(main, /heroFigureScale\(heroLocalHeight\('mounted'/);
  assert.match(main, /heroFigureScale\(heroLocalHeight\('on-foot'/);
  const actorSource = fs.readFileSync(new URL('../src/client/actor.js', import.meta.url), 'utf8');
  assert.match(actorSource, /'data-mount-id':/);
  assert.doesNotMatch(actorSource, /appendMountBiomeAccent/);
  assert.doesNotMatch(actorSource, /data-mount-accent/);
});

test('M5 adversarial corners, endpoints, clock, facing, and mount gait', () => {
  for (const points of rightAnglePolylines) {
    const joints = rightAngleJoints(points);
    assert.ok(joints.length >= 1, 'right-angle fixture lost its corner');
    for (const joint of joints) {
      const sample = travelSample(points, joint / (points.length - 1));
      const gap = Math.hypot(sample.x - (points[joint][0] + 0.5), sample.y - (points[joint][1] + 0.5));
      assert.ok(gap > 0.1, `a right-angle polyline passes through the sharp corner at joint ${joint}`);
    }
  }

  assert.throws(() => travelSample([], 0), /Empty travel/, 'empty travel at u=0 misses the defined case');
  assert.throws(() => travelSample([], 1), /Empty travel/, 'empty travel at u=1 misses the defined case');
  for (const points of endpointPolylines) {
    const start = travelSample(points, 0);
    const end = travelSample(points, 1);
    const last = points[points.length - 1];
    assert.equal(start.x, points[0][0] + 0.5, 'travelSample at u=0 misses the first point');
    assert.equal(start.y, points[0][1] + 0.5, 'travelSample at u=0 misses the first point');
    assert.equal(end.x, last[0] + 0.5, 'travelSample at u=1 misses the last point');
    assert.equal(end.y, last[1] + 0.5, 'travelSample at u=1 misses the last point');
  }

  for (const points of straightPolylines) {
    for (const u of sampleParameters(48, points)) {
      const drift = straightDrift(points, travelSample(points, u));
      assert.notEqual(drift, null, 'straight fixture left its axis');
      assert.ok(drift < 0.05, `a straight polyline leaves the line by more than a fraction of a cell (${drift})`);
    }
  }

  const started = 2500;
  const duration = 80;
  const width = 0.04;
  const startSpan = easedSpan(heroTravelEase, travelProgress, started, duration, 0, width);
  const midSpan = easedSpan(heroTravelEase, travelProgress, started, duration, 0.5, 0.5 + width);
  const endSpan = easedSpan(heroTravelEase, travelProgress, started, duration, 0.95, 0.99);
  assert.ok(startSpan < width, 'hero travel clock is linear in time');
  assert.ok(endSpan < width, 'hero travel clock is linear in time');
  assert.ok(startSpan < midSpan, 'the middle of the duration is not slower at the ends than a linear clock');
  assert.ok(endSpan < midSpan, 'the middle of the duration is not slower at the ends than a linear clock');

  const line = [[0, 0], [10, 0]];
  const at = fraction => steppedHero(main, line, fraction * duration, duration);
  const origin = at(0);
  const departed = at(width);
  const midStart = at(0.5);
  const midEnd = at(0.5 + width);
  const arrivalStart = at(0.95);
  const arrivalEnd = at(0.99);
  const liveStart = departed[0] - origin[0];
  const liveMid = midEnd[0] - midStart[0];
  const liveEnd = arrivalEnd[0] - arrivalStart[0];
  assert.ok(liveStart < 10 * width, 'hero travel clock is linear in time');
  assert.ok(liveEnd < 10 * width, 'hero travel clock is linear in time');
  assert.ok(liveStart < liveMid, 'the middle of the duration is not slower at the ends than a linear clock');
  assert.ok(liveEnd < liveMid, 'the middle of the duration is not slower at the ends than a linear clock');
  for (const [fraction, live] of [[0, origin], [width, departed], [0.5, midStart], [0.5 + width, midEnd], [0.95, arrivalStart], [0.99, arrivalEnd]]) {
    const sample = travelSample(line, heroTravelEase(travelProgress(0, fraction * duration, duration)));
    assert.ok(Math.abs(live[0] - sample.x) < 1e-6 && Math.abs(live[1] - sample.y) < 1e-6, 'the live hero travel clock left the eased sample');
  }

  for (const points of pureVerticalPolylines) {
    const start = travelSample(points, 0).facing;
    const end = travelSample(points, 1).facing;
    assert.ok(['se', 'sw', 'ne', 'nw'].includes(start) && ['se', 'sw', 'ne', 'nw'].includes(end));
    const dy = points[1][1] - points[0][1];
    assert.equal(start, dy < 0 ? 'ne' : 'se');
  }
  assert.notEqual(travelSample([[0, 0], [3, 2]], 0.5).facing, travelSample([[0, 2], [3, 0]], 0.5).facing);
  for (const points of verticalStepPolylines) {
    const facing = [];
    for (let i = 0; i <= 20; i += 1) facing.push(travelSample(points, i / 20).facing);
    assert.ok(facing.every(value => ['se', 'sw', 'ne', 'nw'].includes(value)));
  }
  assert.equal(travelSample([[4, 0], [1, 0], [1, 4]], 0).facing, 'sw');
  assert.equal(travelSample([[4, 0], [1, 0], [1, 4]], 1).facing, 'se');

  const sweep = gaitSweep(mountGait, -0.02, 1.02, 0.001);
  assert.ok(sweep.maxStep < 0.5, 'mount gait snaps between two constant poses for a small step in t');
  assert.ok(sweep.minStep > 0.05, 'mount gait snaps between two constant poses for a small step in t');
  assert.ok(sweep.poses > 2, 'mount gait snaps between two constant poses for a small step in t');
  const gaitTimes = [-1.2, -0.001, 0, 0.001, 0.15, 0.25, 0.251, 0.5, 0.85, 0.999, 1, 1.001, 2.4, 10.25, 100000.25];
  for (const t of gaitTimes) {
    assert.deepEqual(mountGait(t, true), [6, 6, 6, 6], 'reduced mount gait still changes the pose as t changes');
    for (const reduced of [false, true]) {
      const pose = mountGait(t, reduced);
      assert.ok(
        Array.isArray(pose) && pose.length === 4 && pose.every(value => typeof value === 'number' && Number.isFinite(value)),
        `mount gait return is no longer a four-number list at t=${t} reduced=${reduced}`,
      );
    }
  }
});

test('M6 adventure opens at 1.32× on the hero and still zooms from 1× to 3×', () => {
  const opening = openingZooms(main);
  assert.equal(opening.declared, 1.32, 'the adventure entry camera zoom is not 1.32');
  assert.deepEqual(opening.resets, [1.32], 'the adventure entry camera zoom is not 1.32');
  assert.equal(opening.callUsesViewZoom, true, 'the adventure call site does not use the entry zoom');
  assert.equal(opening.resetBeforeCall, true, 'the adventure entry camera zoom is not 1.32');
  assert.equal(opening.heroCenter, true, 'the opening camera is not centered on the hero');
  const projection = fs.readFileSync(new URL('../src/client/projection.js', import.meta.url), 'utf8');
  assert.match(projection, /export function adventureCamera\(source, width, height, point, zoom = 1\)/);
  const source = [1376, 768];
  for (const [width, height] of [[1280, 720], [933, 424], [825, 375]]) {
    for (const point of [[200, 120], [688, 384], [1200, 700]]) {
      const fit = adventureCamera(source, width, height, point, 1.32);
      assert.ok(fit.scale > adventureCamera(source, width, height, point, 1).scale, '1.32× is not tighter than the default camera');
      assert.ok(fit.offset[0] <= 1e-6 && fit.offset[1] <= 1e-6, '1.32× leaves a blank bar');
      assert.ok(fit.offset[0] + source[0] * fit.scale >= width - 1e-6, '1.32× leaves a blank bar');
      assert.ok(fit.offset[1] + source[1] * fit.scale >= height - 1e-6, '1.32× leaves a blank bar');
    }
  }
  const zoomOut = wheelZoomAdventureCamera(source, 1280, 720, [688, 384], 1.32, [640, 360], 50000);
  const zoomIn = wheelZoomAdventureCamera(source, 1280, 720, [688, 384], 1.32, [640, 360], -50000);
  assert.equal(zoomOut.zoom, 1);
  assert.equal(zoomIn.zoom, 3);
  assert.match(functionBody(main, 'paintAdventureCameraControls'), /Math\.max\(1, Math\.min\(3, adventureCameraView\.zoom \+ amount\)\)/);
});

test('M6 travel follow uses the camera lerp and stops while the map is dragged', () => {
  const wiring = travelFollowWiring(main);
  assert.equal(wiring.frameCallsSync, true, 'travel follow is skipped');
  assert.equal(wiring.stepStoresHero, true, 'travel follow is skipped');
  assert.equal(wiring.dragClearsFollow, true, 'follow continues during an active drag');
  assert.equal(wiring.dragGuard, true, 'follow continues during an active drag');
  assert.equal(wiring.followResumes, true, 'the follow control does not resume travel follow');
  assert.equal(wiring.usesLerp, true, 'travel follow is skipped');
  assert.ok(wiring.travelRestarts >= 1, 'travel follow is skipped when a journey starts');
  const expected = lerpAdventureCameraCenter([0, 0], [40, 20], 0.24, false, 0.5);
  const followed = runTravelCamera(main, lerpAdventureCameraCenter, {
    followTravel: true, dragging: false, center: [0, 0], heroX: 40, heroY: 20,
  });
  assert.equal(followed.lerpCalls, 1, 'travel follow is skipped');
  assert.deepEqual(followed.center, expected, 'travel follow is skipped');
  const dragged = runTravelCamera(main, lerpAdventureCameraCenter, {
    followTravel: true, dragging: true, center: [0, 0], heroX: 40, heroY: 20,
  });
  assert.equal(dragged.lerpCalls, 0, 'follow continues during an active drag');
  assert.deepEqual(dragged.center, [0, 0], 'follow continues during an active drag');
  assert.equal(dragged.targetCenter, null, 'follow continues during an active drag');
  const held = runTravelCamera(main, lerpAdventureCameraCenter, {
    followTravel: false, dragging: false, center: [10, 10], heroX: 40, heroY: 20,
  });
  assert.equal(held.lerpCalls, 0, 'follow continues after a drag');
  assert.deepEqual(held.center, [10, 10], 'follow continues after a drag');
  const arrived = runTravelArrival(main, lerpAdventureCameraCenter, {
    followTravel: true, dragging: false, center: [0, 0],
  });
  assert.equal(arrived.travelMotion, null, 'the completion frame did not end the journey');
  assert.equal(arrived.lerpCalls, 1, 'the completion frame left the camera center off the hero');
  assert.deepEqual(arrived.center, [8.5, 4.5], 'the completion frame left the camera center off the hero');
  const draggedArrival = runTravelArrival(main, lerpAdventureCameraCenter, {
    followTravel: false, dragging: true, center: [0, 0],
  });
  assert.equal(draggedArrival.lerpCalls, 0, 'follow continued after a drag on the completion frame');
  assert.deepEqual(draggedArrival.center, [0, 0], 'follow continued after a drag on the completion frame');
});

test('M6 returning to Adventure after an off-screen journey finishes on the hero', () => {
  const adventure = sliceBetween(main, 'function adventure()', 'const classChoiceOpen');
  const at = adventure.indexOf('if (u >= 1)');
  assert.ok(at >= 0, 'the return painter no longer ends a finished journey');
  assert.match(adventure.slice(at, at + 80), /^if \(u >= 1\) settleFinishedAdventureTravel\(\)/);
  assert.doesNotMatch(adventure, /if \(u >= 1\) \{ travelMotion = null/);
  const back = runOffscreenReturn(main, lerpAdventureCameraCenter, { followTravel: true, center: [0, 0] });
  assert.equal(back.travelMotion, null, 'the return path did not finish the journey');
  assert.equal(back.lerpCalls, 1, 'the return path leaves the camera center off the hero');
  assert.deepEqual(back.center, [8.5, 4.5], 'the return path leaves the camera center off the hero');
  const dragged = runOffscreenReturn(main, lerpAdventureCameraCenter, { followTravel: false, center: [0, 0] });
  assert.equal(dragged.lerpCalls, 0, 'a drag recentered the camera on return');
  assert.deepEqual(dragged.center, [0, 0], 'a drag recentered the camera on return');
});

test('M6 minimap accepts pointer input and pans the camera', () => {
  const values = minimapPointerValue(polish);
  assert.ok(values.length >= 1, 'the minimap has pointer-events none');
  for (const value of values) assert.notEqual(value, 'none', 'the minimap has pointer-events none');
  assert.ok(values.includes('auto'), 'the minimap has pointer-events none');
  const wiring = minimapWiring(main);
  assert.equal(wiring.binds, true, 'a minimap point does not move the camera center');
  assert.equal(wiring.pointerDown, true, 'a minimap point does not move the camera center');
  assert.equal(wiring.pointerMove, true, 'a minimap point does not move the camera center');
  assert.equal(wiring.callsCenter, true, 'a minimap point does not move the camera center');
  assert.match(main, /adventureCameraView\.center = minimapCameraCenter\(/);
  const source = [1376, 768];
  const matrix = [80, 0, 0, 80, 0, 0];
  const parked = [200, 200];
  const left = runMinimapCenter(main, project, adventureCamera, {
    playerX: 8, playerY: 4, u: 0.1, v: 0.5, worldToSource: matrix, sourceSize: source, width: 1280, height: 720, zoom: 1.32,
  });
  const right = runMinimapCenter(main, project, adventureCamera, {
    playerX: 8, playerY: 4, u: 0.9, v: 0.5, worldToSource: matrix, sourceSize: source, width: 1280, height: 720, zoom: 1.32,
  });
  assert.ok(Math.hypot(left[0] - parked[0], left[1] - parked[1]) > 20, 'a minimap point does not move the camera center');
  assert.ok(Math.hypot(right[0] - left[0], right[1] - left[1]) > 20, 'a minimap point does not move the camera center');
});

function cameraGap(center, hero) {
  return Math.hypot(center[0] - hero[0], center[1] - hero[1]);
}

function projectedHero(matrix, points) {
  const end = points[points.length - 1];
  return project(matrix, [end[0] + 0.5, end[1] + 0.5]);
}

test('adversarial adventure entry zoom stays 1.32 and the exported camera default stays 1', () => {
  const literals = entryZoomLiterals(main);
  assert.equal(literals.declared, '1.32', 'the adventure entry zoom is not 1.32');
  assert.equal(literals.reset, '1.32', 'the adventure entry zoom is not 1.32');
  assert.equal(literals.callUsesViewZoom, true, 'the adventure entry zoom is not 1.32');
  const entries = [
    { priorWorld: null, priorCampaign: undefined, worldId: 'valley', campaignId: 'camp-1', zoom: 3, center: [9, 9], manual: true, followTravel: false },
    { priorWorld: 'valley', priorCampaign: 'camp-1', worldId: 'valley', campaignId: 0, zoom: 1, center: [1e6, -1e6], manual: true, followTravel: false },
    { priorWorld: 'valley', priorCampaign: 0, worldId: 'gunpowder', campaignId: '', zoom: 2.5, center: null, manual: false, followTravel: true },
  ];
  for (const entry of entries) {
    const reset = runEntryReset(main, { ...entry, targetCenter: [4, 4] });
    assert.equal(reset.zoom, 1.32, 'the adventure entry zoom is not 1.32');
    assert.equal(reset.center, null, 'the opening camera is not centered on the hero');
    assert.equal(reset.targetCenter, null, 'the opening camera is not centered on the hero');
    assert.equal(reset.manual, false, 'the opening camera is not centered on the hero');
    assert.equal(reset.followTravel, true, 'the opening camera is not centered on the hero');
    assert.equal(reset.worldId, entry.worldId, 'the adventure entry zoom is not 1.32');
    assert.equal(reset.campaignId, entry.campaignId, 'the adventure entry zoom is not 1.32');
  }
  const source = [1376, 768];
  const samples = [
    [1, 1, [0, 0]],
    [1, 1, [1376, 768]],
    [825, 375, [0, 0]],
    [825, 375, [1376, 768]],
    [825, 375, [-40, 900]],
    [933, 424, [688, 384]],
    [8000, 50, [1376, 0]],
    [1280, 720, [200.5, 700.25]],
  ];
  for (const [width, height, point] of samples) {
    const omitted = adventureCamera(source, width, height, point);
    const explicit = adventureCamera(source, width, height, point, 1);
    const viaUndefined = adventureCamera(source, width, height, point, undefined);
    const opened = adventureCamera(source, width, height, point, 1.32);
    assert.deepEqual(omitted.scale, explicit.scale, 'adventureCamera default zoom is no longer 1');
    assert.deepEqual(omitted.offset, explicit.offset, 'adventureCamera default zoom is no longer 1');
    assert.deepEqual(viaUndefined.scale, explicit.scale, 'adventureCamera default zoom is no longer 1');
    assert.ok(omitted.scale < opened.scale, 'adventureCamera default zoom is no longer 1');
  }
  assert.match(adventureCamera.toString(), /zoom = 1\)/, 'adventureCamera default zoom is no longer 1');
});

test('adversarial a drag during travel clears follow and the completion frame lands on the hero', () => {
  const frameFit = {
    fit: { window: [100, 80, 640, 360], scale: 1.5, offset: [-150, -120] },
    sourceSize: [1376, 768],
    rect: { width: 1280 },
    width: 1280,
    height: 720,
  };
  const drags = [
    { pointerId: 7, originX: 100, originY: 100, clientX: 109, clientY: 100, zoom: 1.32, pointers: [[7, [100, 100]]] },
    { pointerId: 3, originX: 40, originY: 40, clientX: 46, clientY: 46, zoom: 3, pointers: [[3, [40, 40]]] },
    { pointerId: 1, originX: 0, originY: 0, clientX: 50000, clientY: -40000, zoom: 1, pointers: [[1, [0, 0]]] },
    { pointerId: 1, originX: 10, originY: 10, clientX: 11, clientY: 10, zoom: 1, pointers: [[1, [10, 10]], [2, [10, 10]]] },
  ];
  for (const drag of drags) {
    const finished = runDragThroughCompletion(main, adventureCamera, lerpAdventureCameraCenter, project, {
      ...drag,
      frameFit,
      center: [10, 10],
      points: [[0, 0], [20, 0]],
      matrix: [1, 0, 0, 1, 0, 0],
    });
    assert.equal(finished.followTravel, false, 'a drag during travel keeps follow on');
    assert.equal(finished.travelMotion, null, 'a drag during travel keeps follow on');
    assert.deepEqual(finished.center, finished.parked, 'a drag during travel keeps follow on');
  }
  const matrix = [3, 1, -2, 4, 10, -5];
  const completions = [
    { points: [[-2, -3], [0, 0], [4, 1]], motionTime: 1, duration: 1, center: [1e6, -1e6] },
    { points: [[0, 0]], motionTime: 0, duration: 0, center: null },
    { points: [[15, 8], [15, 0], [0, 0]], motionTime: 1e16, duration: 8, center: [-10000, 8000] },
  ];
  for (const input of completions) {
    const hero = projectedHero(matrix, input.points);
    const arrived = runCompletionFrame(main, lerpAdventureCameraCenter, project, {
      ...input,
      followTravel: true,
      matrix,
    });
    assert.equal(arrived.travelMotion, null, 'the completion frame left the camera center off the hero');
    assert.equal(arrived.followTravel, true, 'the completion frame left the camera center off the hero');
    assert.ok(cameraGap(arrived.center, hero) <= 1e-6, `the completion frame left the camera center off the hero (${arrived.center} vs ${hero})`);
  }
});

test('adversarial returning after an off-screen clock finish stays on the hero unless the player dragged', () => {
  const matrix = [3, 1, -2, 4, 10, -5];
  const points = [[-2, -3], [0, 0], [4, 1]];
  const hero = projectedHero(matrix, points);
  const views = ['kingdom', 'tactical', 'hero', 'defense', 'home', 'war', 'army'];
  const returns = [
    { center: [1e6, -1e6], motionTime: 1, duration: 1, liveHero: false },
    { center: null, motionTime: 0, duration: 0, liveHero: true },
    { center: [-10000, 8000], motionTime: 1e16, duration: 8, liveHero: false },
  ];
  for (const awayView of views) {
    for (const input of returns) {
      const back = runClockReturn(main, lerpAdventureCameraCenter, project, heroTravelEase, travelProgress, {
        ...input,
        awayView,
        followTravel: true,
        points,
        matrix,
        worldId: 'valley',
        campaignId: 0,
      });
      assert.equal(back.followTravel, true, 'the return path leaves the camera center off the hero');
      assert.equal(back.zoom, 1.32, 'the return path leaves the camera center off the hero');
      assert.ok(back.u >= 1, 'the return path leaves the camera center off the hero');
      assert.equal(back.travelMotion, null, 'the return path leaves the camera center off the hero');
      assert.ok(cameraGap(back.center, hero) <= 1e-6, `the return path leaves the camera center off the hero (${awayView} ${back.center} vs ${hero} u=${back.u})`);
    }
  }
  const parked = [hero[0] + 0.4, hero[1]];
  const far = [0, 0];
  for (const awayView of views) {
    const nearDrag = runClockReturn(main, lerpAdventureCameraCenter, project, heroTravelEase, travelProgress, {
      awayView,
      followTravel: false,
      center: parked,
      points,
      matrix,
      worldId: 'valley',
      campaignId: 0,
      motionTime: 1,
      duration: 1,
      liveHero: true,
    });
    assert.equal(nearDrag.followTravel, false, 'a drag recentered the camera on return');
    assert.deepEqual(nearDrag.center, parked, 'a drag recentered the camera on return');
    const farDrag = runClockReturn(main, lerpAdventureCameraCenter, project, heroTravelEase, travelProgress, {
      awayView,
      followTravel: false,
      center: far,
      points: [[0, 0]],
      matrix,
      worldId: 'valley',
      campaignId: 0,
      motionTime: 0,
      duration: 0,
      liveHero: false,
    });
    assert.equal(farDrag.followTravel, false, 'a drag recentered the camera on return');
    assert.deepEqual(farDrag.center, far, 'a drag recentered the camera on return');
  }
});

test('adversarial minimap corners and the hero cell move the camera', () => {
  const pointerValues = [...minimapSelfPointerValues(polish), ...minimapSelfPointerValues(game)];
  assert.ok(pointerValues.length >= 1, 'the minimap has pointer-events none');
  for (const value of pointerValues) assert.notEqual(value, 'none', 'the minimap has pointer-events none');
  assert.ok(pointerValues.includes('auto'), 'the minimap has pointer-events none');
  const paint = functionSource(main, 'paintAdventureMinimap');
  assert.match(paint, /host\.style\.pointerEvents = 'auto'/, 'the minimap has pointer-events none');
  assert.doesNotMatch(paint, /host\.style\.pointerEvents = 'none'/, 'the minimap has pointer-events none');
  const source = [1376, 768];
  const matrix = [80, 0, 0, 80, 0, 0];
  const parked = [200, 200];
  const aim = (playerX, playerY, u, v) => {
    const fit = adventureCamera(source, 1280, 720, project(matrix, [playerX - 5 + u * 10, playerY - 5 + v * 10]), 1.32);
    return [fit.window[0] + fit.window[2] / 2, fit.window[1] + fit.window[3] / 2];
  };
  const layouts = [
    { left: 400, top: 250, width: 148, height: 148 },
    { left: 0, top: 0, width: 1, height: 1 },
  ];
  for (const player of [{ x: 8.5, y: 4.5 }, { x: 0.5, y: 0.5 }, { x: 15.5, y: 8.5 }]) {
    for (const rect of layouts) {
      const probes = [
        { u: 0, v: 0, clientX: rect.left, clientY: rect.top },
        { u: 0.5, v: 0.5, clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 },
        { u: 1, v: 1, clientX: rect.left + rect.width, clientY: rect.top + rect.height },
        { u: 0, v: 0, clientX: rect.left - 10000, clientY: rect.top - 10000 },
      ];
      const centers = probes.map(probe => runMinimapPointer(main, project, adventureCamera, {
        playerX: player.x,
        playerY: player.y,
        worldToSource: matrix,
        sourceSize: source,
        width: 1280,
        height: 720,
        zoom: 1.32,
        parked,
        rect,
        clientX: probe.clientX,
        clientY: probe.clientY,
      }));
      probes.forEach((probe, index) => {
        const expected = aim(player.x, player.y, probe.u, probe.v);
        assert.deepEqual(centers[index].center, expected, 'a minimap point does not move the camera center');
        assert.equal(centers[index].followTravel, false, 'a minimap point does not move the camera center');
        assert.equal(centers[index].targetCenter, null, 'a minimap point does not move the camera center');
        assert.equal(centers[index].manual, true, 'a minimap point does not move the camera center');
        assert.ok(cameraGap(centers[index].center, parked) > 20, 'a minimap point does not move the camera center');
      });
      if (player.x === 8.5 && player.y === 4.5) {
        assert.ok(cameraGap(centers[0].center, centers[1].center) > 20, 'a minimap point does not move the camera center');
        assert.ok(cameraGap(centers[1].center, centers[2].center) > 20, 'a minimap point does not move the camera center');
        assert.ok(cameraGap(centers[0].center, centers[2].center) > 20, 'a minimap point does not move the camera center');
      }
      assert.deepEqual(centers[3].center, centers[0].center, 'a minimap point does not move the camera center');
    }
  }
});

function shadowNode(name, values = {}) {
  const attributes = new Map(Object.entries(values).map(([key, value]) => [key, String(value)]));
  return {
    name,
    childNodes: [],
    append(...nodes) {
      for (const child of nodes) this.childNodes.push(child);
    },
    getAttribute(key) { return attributes.get(key) ?? null; },
  };
}

function maskHas(mask, x, y) {
  return (mask ?? []).some(cell => cell[0] === x && cell[1] === y);
}

function referenceClosed(world, x, y) {
  const ref = world.referenceGeometry?.geometry;
  const listed = cells => (cells ?? []).some(cell => cell[0] === x && cell[1] === y);
  return listed(ref?.obstacles) || listed(ref?.blocked);
}

test('M7 anchors stay off water, cliffs, and excluded scenery', () => {
  assert.equal(worlds.length, 12);
  for (const world of worlds) {
    assert.equal(world.geometry.version, 4, `${world.id} geometry version changed`);
    for (const seed of [undefined, ...Array.from({ length: 20 }, (_, index) => index)]) {
      const geo = adventureGeometryForWorld(contract.geometry.adventure, world, seed);
      const map = adventureMap(geo);
      for (const [id, point] of Object.entries(geo.anchors)) {
        if (!Array.isArray(point)) continue;
        const x = Math.floor(point[0]);
        const y = Math.floor(point[1]);
        const where = `${world.id} seed ${seed ?? 'baseline'} ${id} at ${x},${y}`;
        assert.equal(maskHas(geo.terrainMasks?.water, x, y), false, `${where} sits on water`);
        assert.equal(maskHas(geo.terrainMasks?.cliff, x, y), false, `${where} sits on a cliff`);
        assert.equal(referenceClosed(world, x, y), false, `${where} sits on reference scenery`);
        assert.equal(anchorGroundFault(geo, world, map, x, y), null, where);
      }
    }
  }
});

test('M7 contact shadows are feathered gradients and sprites stay grounded', () => {
  const host = shadowNode('g');
  paintAdventureSites(host, shadowNode, {
    feet: [40, 80],
    siteId: 'mill',
    shadow: contactShadowAttrs(40, 'mill'),
    sprite: { href: 'mill.png', x: 20, y: 10, width: 40, height: 70, biome: 'plains', grounded: true },
  });
  const ellipses = host.childNodes.filter(node => node.name === 'ellipse');
  const shadows = ellipses.filter(node => node.getAttribute('data-contact-shadow'));
  const filled = ellipses.filter(node => node.getAttribute('fill') && node.getAttribute('fill') !== 'none' && !node.getAttribute('data-contact-shadow'));
  assert.equal(shadows.length, 1);
  assert.equal(filled.length, 0);
  assert.equal(shadows[0].getAttribute('data-contact-shadow'), 'mill');
  assert.match(shadows[0].getAttribute('fill'), /^url\(#/);
  assert.doesNotMatch(shadows[0].getAttribute('fill'), /rgba\(|^#/i);
  const gradient = host.childNodes.find(node => node.name === 'radialGradient');
  assert.equal(gradient?.name, 'radialGradient');
  const stops = gradient.childNodes.filter(node => node.name === 'stop');
  assert.ok(stops.length >= 2, 'contact shadow gradient has no stops');
  const first = Number(stops[0].getAttribute('stop-opacity'));
  const last = Number(stops[stops.length - 1].getAttribute('stop-opacity'));
  assert.ok(first > last, 'contact shadow is a hard flat fill');
  assert.equal(last, 0, 'contact shadow does not feather out');
  const sprite = host.childNodes.find(node => node.name === 'image');
  assert.equal(sprite.getAttribute('data-grounded'), '1');
  assert.equal(sprite.getAttribute('data-biome-tint'), 'plains');

  const flat = shadowNode('g');
  paintAdventureSites(flat, shadowNode, {
    feet: [10, 20],
    siteId: 'ruin',
    shadow: { rx: 8, ry: 3, dx: 1, dy: 1, fill: 'rgba(0,0,0,0.28)' },
    sprite: { href: 'ruin.png', x: 0, y: 0, width: 20, height: 30 },
  });
  const flatShadow = flat.childNodes.find(node => node.getAttribute('data-contact-shadow') === 'ruin');
  assert.equal(flatShadow.getAttribute('data-contact-shadow'), 'ruin');
  assert.match(flatShadow.getAttribute('fill'), /^url\(#/);
  assert.equal(flat.childNodes.some(node => node.name === 'radialGradient'), true, 'a flat fill was left without a gradient');

  const top = rowDepthScale(0, 10);
  const bottom = rowDepthScale(9, 10);
  assert.ok(Math.abs(top - 0.9) < 0.021, `upper-row depth is ${top}`);
  assert.ok(Math.abs(bottom - 1.08) < 0.021, `lower-row depth is ${bottom}`);
  assert.ok(bottom > rowDepthScale(4, 10));
  const hero = heroCssHeight(1280, 720);
  assert.ok(hero >= 40 && hero <= 52, `heroCssHeight left the band (${hero})`);
  for (const [category, band] of Object.entries(SIZE_LADDER)) {
    const height = DISPLAY_HEIGHT[category];
    if (height == null) continue;
    assert.ok(height >= band[0] && height <= band[1], `${category} reference ${height} left [${band}]`);
  }
  const tints = ['plains', 'snow', 'forest', 'desert', 'swamp', 'coastal', 'ruins', 'waste'].map(biome => biomeSpriteTint(biome));
  assert.equal(new Set(tints).size, tints.length);
  for (const tint of tints) assert.equal(polish.includes(tint), true, tint);
  assert.match(main, /data-biome-tint/);
  assert.match(main, /data-grounded/);
  assert.match(main, /rowDepthScale\(/);
  assert.match(game, /image\[data-grounded="1"\]/);
  assert.match(main, /appendFeatheredContactShadow\(/);
});

test('M7 adversarial anchors stay off water, cliffs, and reference closures', () => {
  assert.equal(worlds.length, 12);
  for (const named of NAMED_CLOSED) {
    const world = worlds.find(entry => entry.id === named.worldId);
    assert.equal(closureKind(world, named.x, named.y), named.kind, `${named.worldId} ${named.x},${named.y} is no longer ${named.kind}`);
  }
  for (const world of worlds) {
    for (const seed of ANCHOR_SEEDS) {
      const geo = adventureGeometryForWorld(contract.geometry.adventure, world, seed);
      const map = adventureMap(geo);
      const points = Object.entries(geo.anchors);
      if (geo.anchors['guard-mine']) points.push(['guard-mine', geo.anchors['guard-mine']]);
      for (const [id, point] of points) {
        const where = `${world.id} seed ${seed ?? 'baseline'} ${id} at ${point}`;
        assert.equal(placedClosure(world, point), null, `${where} sits on ${placedClosure(world, point)}`);
        const x = Math.floor(point[0]);
        const y = Math.floor(point[1]);
        assert.equal(maskHas(geo.terrainMasks?.water, x, y), false, `${where} sits on water`);
        assert.equal(maskHas(geo.terrainMasks?.cliff, x, y), false, `${where} sits on a cliff`);
        assert.equal(referenceClosed(world, x, y), false, `${where} sits on reference scenery`);
        assert.equal(anchorGroundFault(geo, world, map, x, y), null, where);
        for (const named of NAMED_CLOSED) {
          if (named.worldId !== world.id) continue;
          assert.equal(x === named.x && y === named.y, false, `${where} sits on ${named.kind} ${named.x},${named.y}`);
        }
      }
    }
  }
});

test('M7 adversarial ground check rejects reference scenery when live obstacles are empty', () => {
  const maps = openMaps();
  for (const world of worlds) {
    assert.equal(world.geometry.obstacles.length, 0, `${world.id} live obstacles are no longer empty`);
    for (const [x, y] of maskCells(world, 'water')) {
      for (const obstacles of LIVE_OBSTACLE_LISTS) {
        const geometry = { ...world.geometry, obstacles };
        for (const map of maps) {
          assert.equal(anchorGroundFault(geometry, world, map, x, y), 'water', `${world.id} ${x},${y} water is legal`);
        }
      }
    }
    for (const [x, y] of maskCells(world, 'cliff')) {
      const onWater = maskCells(world, 'water').some(cell => cell[0] === x && cell[1] === y);
      for (const obstacles of LIVE_OBSTACLE_LISTS) {
        const geometry = { ...world.geometry, obstacles };
        for (const map of maps) {
          assert.equal(
            anchorGroundFault(geometry, world, map, x, y),
            onWater ? 'water' : 'cliff',
            `${world.id} ${x},${y} cliff is legal`,
          );
        }
      }
    }
    const cells = referenceCells(world);
    for (const cell of cells) {
      for (const obstacles of LIVE_OBSTACLE_LISTS) {
        const geometry = emptyLiveGeometry(world, obstacles);
        for (const map of maps) {
          assert.equal(
            anchorGroundFault(geometry, world, map, cell.x, cell.y),
            'scenery',
            `${world.id} ${cell.kind} ${cell.x},${cell.y} is legal while live obstacles are empty`,
          );
        }
      }
    }
  }
  const injected = injectedReferenceWorld();
  const bare = {
    obstacles: [],
    sites: [],
    exitSeal: [],
    bridges: [],
    terrainMasks: { water: [], cliff: [] },
  };
  for (const cell of referenceCells(injected)) {
    for (const obstacles of LIVE_OBSTACLE_LISTS) {
      for (const map of maps) {
        assert.equal(
          anchorGroundFault({ ...bare, obstacles }, injected, map, cell.x, cell.y),
          'scenery',
          `injected ${cell.kind} ${cell.x},${cell.y} is legal while live obstacles are empty`,
        );
      }
    }
  }
  const marsh = worlds.find(entry => entry.id === 'haunted-marsh');
  const grass = worlds.find(entry => entry.id === 'grasslands');
  const open = { blocked: new Set(), bridge: new Set() };
  assert.equal(anchorGroundFault(emptyLiveGeometry(marsh, []), marsh, open, 14, 1), 'scenery', 'haunted-marsh 14,1 reference obstacle is legal');
  assert.equal(anchorGroundFault(emptyLiveGeometry(grass, []), grass, open, 12, 2), 'scenery', 'grasslands 12,2 reference blocked is legal');
  assert.equal(anchorGroundFault(emptyLiveGeometry(grass, []), grass, open, 12, 3), 'scenery', 'grasslands 12,3 reference blocked is legal');
});

test('M7 adversarial tundra guard-ruin stays off cliff cell 13.5, 3.5', () => {
  const tundra = worlds.find(entry => entry.id === TUNDRA_CLIFF_GUARD.worldId);
  const [cliffX, cliffY] = TUNDRA_CLIFF_GUARD.cell;
  assert.equal(closureKind(tundra, cliffX, cliffY), 'cliff', 'tundra 13,3 is no longer a cliff');
  assert.deepEqual(tundra.geometry.anchors['guard-ruin'], TUNDRA_CLIFF_GUARD.storedLive);
  assert.deepEqual(tundra.referenceGeometry.geometry.anchors['guard-ruin'], TUNDRA_CLIFF_GUARD.storedReference);
  assert.notDeepEqual(tundra.geometry.anchors['guard-ruin'], TUNDRA_CLIFF_GUARD.anchor, 'stored tundra guard-ruin is back on cliff cell 13.5, 3.5');
  assert.notDeepEqual(tundra.referenceGeometry.geometry.anchors['guard-ruin'], TUNDRA_CLIFF_GUARD.anchor, 'stored tundra reference guard-ruin is back on cliff cell 13.5, 3.5');
  const open = { blocked: new Set(), bridge: new Set() };
  assert.equal(anchorGroundFault({ ...tundra.geometry, obstacles: [] }, tundra, open, cliffX, cliffY), 'cliff', 'tundra cliff 13,3 is legal when live obstacles are empty');
  for (const seed of ANCHOR_SEEDS) {
    const geo = adventureGeometryForWorld(contract.geometry.adventure, tundra, seed);
    const placed = geo.anchors['guard-ruin'];
    assert.ok(Array.isArray(placed), `tundra seed ${seed ?? 'baseline'} lost guard-ruin`);
    assert.notDeepEqual(placed, TUNDRA_CLIFF_GUARD.anchor, `tundra seed ${seed ?? 'baseline'} guard-ruin is back on cliff cell 13.5, 3.5`);
    assert.equal(Math.floor(placed[0]) === cliffX && Math.floor(placed[1]) === cliffY, false, `tundra seed ${seed ?? 'baseline'} guard-ruin sits on cliff 13,3`);
  }
});

test('M7 adversarial contact shadows keep the feathered gradient', () => {
  const host = shadowNode('g');
  SHADOW_IDS.forEach((id, index) => {
    const fill = FLAT_SHADOW_FILLS[index % FLAT_SHADOW_FILLS.length];
    paintAdventureSites(host, shadowNode, {
      feet: [index, index],
      siteId: id,
      shadow: { rx: 4, ry: 1, dx: 0, dy: 0, fill },
    });
    appendFeatheredContactShadow(host, shadowNode, { rx: 2, ry: 1, fill: '#000' }, { cx: index, cy: index, id: `direct-${id}` });
  });
  for (const id of SHADOW_IDS) {
    assertFeatheredShadow(assert, host, id);
    assertFeatheredShadow(assert, host, `direct-${id}`);
  }
  const bare = shadowNode('g');
  for (const width of SHADOW_WIDTHS) {
    const attrs = contactShadowAttrs(width, 'mill');
    assert.match(attrs.fill, /^url\(#/);
    assert.equal(typeof attrs.gradientId, 'string');
    assert.ok(attrs.gradientId.length > 0);
    paintAdventureSites(bare, shadowNode, {
      feet: [8, 9],
      siteId: 'mill',
      shadow: attrs,
    });
  }
  assert.equal(bare.childNodes.filter(node => node.getAttribute('data-contact-shadow') === 'mill').length, SHADOW_WIDTHS.length);
  assert.equal(bare.childNodes.filter(node => node.name === 'radialGradient' && node.getAttribute('data-feathered-shadow') === 'mill').length, SHADOW_WIDTHS.length);
  for (const id of FALSY_SHADOW_IDS) {
    const skipped = shadowNode('g');
    paintAdventureSites(skipped, shadowNode, {
      feet: [1, 2],
      siteId: id,
      shadow: { rx: 3, ry: 1, dx: 0, dy: 0, fill: 'rgba(0,0,0,0.28)' },
    });
    appendFeatheredContactShadow(skipped, shadowNode, { fill: '#000' }, { cx: 0, cy: 0, id });
    for (const ellipse of skipped.childNodes.filter(node => node.name === 'ellipse')) {
      assert.ok(ellipse.getAttribute('data-contact-shadow'), 'contact shadow lost data-contact-shadow');
      assert.match(ellipse.getAttribute('fill'), /^url\(#/);
    }
  }
});

test('M7 adversarial heroCssHeight(1280, 720) stays inside 40..52', () => {
  for (const args of HERO_BAND_CALLS) {
    const hero = heroCssHeight(...args);
    assert.equal(Number.isFinite(hero), true, `heroCssHeight(${args.slice(0, 2).join(', ')}) is not finite (${hero})`);
    assert.ok(hero >= 40 && hero <= 52, `heroCssHeight left [40, 52] (${hero})`);
  }
});

test('M8 shroud covers unvisited cells and leaves visited cells clear', () => {
  const report = shroudReport(shroudCovers);
  assert.equal(report.visitedCovered, false, 'a visited cell is covered by the shroud');
  assert.equal(report.unvisitedOpen, false, 'an unvisited cell is not covered by the shroud');
  const fog = functionBody(main, 'paintAdventureFog');
  assert.match(fog, /shroudCovers\(visited/);
  assert.doesNotMatch(fog, /adventureCellSeen\(/);
  assert.match(fog, /data-shroud': 'exact-visited'/);
  assert.doesNotMatch(fog, /feTurbulence/);
  assert.match(fog, /syncVisitedShroud\(/);
  assert.match(main, /state\.adventure\.visited/);
  const shroudPaint = functionBody(fxSource, 'paintShroud');
  assert.doesNotMatch(shroudPaint, /y \+= 42|fillRect\(0, y|#060b12/);
  assert.match(shroudPaint, /destination-out/);
  assert.match(main, /shroudCovers\(state\.adventure\.visited, site\.approach\[0\], site\.approach\[1\]\)/);
  assert.match(main, /if \(permanentHeroLabel\(\)\) queueLabel\(permanentHeroLabel\(\)/);
  assert.doesNotMatch(main, /drawReviewMount\(/);
  assert.match(main, /guardRevealed = !state\?\.adventure \|\| adventureCellSeen\(state\.adventure\.visited, point\.x, point\.y\)/);
  assert.match(main, /isGuard && threatLevel && guardRevealed/);
  assert.match(main, /centre\[1\] - drawH - 4/);
  const paused = pausedShroudVisit(renderAdventureShroud, syncVisitedShroud);
  assert.equal(paused.visitedCoveredAfterLive, true, 'the live frame did not paint the canvas shroud');
  assert.equal(paused.unvisitedCoveredAfterLive, true, 'the live frame left an unvisited cell clear');
  assert.equal(paused.visitedCoveredWhilePaused, false, 'a visited cell remains inside a canvas shroud that was painted before that visit while motion is paused');
  assert.equal(paused.unvisitedCoveredWhilePaused, true, 'a paused shroud redraw revealed an unvisited cell');
  assert.equal(paused.particlesSteppedWhilePaused, false, 'redrawing the shroud while motion is paused stepped the particle loop');
});

test('M8 route preview keeps a curved current step and a curved future step', () => {
  const adventure = sliceBetween(main, 'function adventure()', 'const classChoiceOpen');
  const marks = routeMarks(adventure, functionBody(main, 'curvedRoutePoints'));
  assert.equal(marks.current, true, 'the route preview lost data-route-segment="current"');
  assert.equal(marks.future, true, 'the route preview lost data-route-segment="future"');
  assert.equal(marks.currentCurve, true, 'the current step is not a curved trail');
  assert.equal(marks.futureCurve, true, 'the future step is not a curved trail');
  assert.equal(marks.samples, true, 'the route curve does not sample the rounded travel path');
  const corner = travelSample([[0, 0], [4, 0], [4, 4]], 0.5);
  assert.ok(Math.hypot(corner.x - 4.5, corner.y - 0.5) > 0.15, 'travel sample sits on the sharp corner');
  assert.match(polish, /\[data-route-segment="current"\][\s\S]{0,180}animation:\s*none/);
  assert.doesNotMatch(polish, /@keyframes\s+adventure-route-march/);
  assert.doesNotMatch(functionBody(main, 'curvedRoutePoints'), /reducedMotion/);
});

test('M8 cache pickup shows a world reward and pulses the matching resource', () => {
  const reward = cacheReward(rewardForAction);
  assert.equal(reward.marker, true, 'a cache pickup does not create a reward marker');
  assert.match(reward.text, /stone/, 'a cache pickup reward does not name the resource');
  assert.ok(reward.pulse.includes('stone'), 'a cache pickup does not pulse the matching resource');
  const rewards = worldRewards(rewardForAction);
  assert.equal(rewards.shrine && rewards.shrine.marker, true, 'shrine study does not produce a world-space reward');
  assert.ok(rewards.shrine.text, 'shrine study does not produce a world-space reward');
  assert.equal(rewards.wisdom && rewards.wisdom.marker, true, 'shrine study does not produce a world-space reward');
  assert.ok(rewards.wisdom.text, 'shrine study does not produce a world-space reward');
  assert.equal(rewards.recruit && rewards.recruit.marker, true, 'recruiting does not produce a world-space reward');
  assert.ok(rewards.recruit.text, 'recruiting does not produce a world-space reward');
  assert.equal(rewards.gate && rewards.gate.marker, true, 'a gate unlock does not produce a world-space reward');
  assert.match(rewards.gate.text, /Gate/, 'a gate unlock does not produce a world-space reward');
  const note = functionBody(main, 'noteAdventureReward');
  assert.match(note, /rewardForAction\(/);
  assert.match(note, /worldReward =/);
  assert.doesNotMatch(note, /type !== 'CLAIM_ADVENTURE_CACHE'/);
  assert.match(functionBody(main, 'act'), /noteAdventureReward\(/);
  assert.match(functionBody(main, 'noteAdventureReward'), /markResourcePulse\(/);
  assert.match(functionBody(main, 'paintWorldReward'), /data-world-reward/);
  assert.match(functionBody(main, 'resources'), /is-reward-pulse/);
  assert.match(functionBody(main, 'resources'), /rewardPulse/);
  assert.match(polish, /resource-chip-pulse/);
  assert.match(polish, /#app\[data-reduced-motion="on"\][\s\S]*resource-chip\.is-reward-pulse[\s\S]*animation:\s*none/);
});

test('M8 sound hooks stay silent when muted, at volume 0, or suspended', async () => {
  globalThis.AudioContext = class {
    constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; }
    createGain() { return { gain: { value: 1, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
    createOscillator() { return { type: '', frequency: { value: 0 }, connect() {}, start() {}, stop() {} }; }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
    resume() { this.state = 'running'; return Promise.resolve(); }
  };
  const report = await silentHooks({ arm, applySettings, suspendAudio, audioCounts, hoofTick, pickupSound, shrineSound, guardWarning });
  assert.equal(report.played, true, 'a sound hook never plays when sound is on');
  assert.equal(report.volumeZeroPlayed, false, 'a sound hook plays when volume is 0');
  assert.equal(report.mutedPlayed, false, 'a sound hook plays when muted');
  assert.equal(report.suspendedPlayed, false, 'a sound hook plays when audio is suspended');
  assert.equal(report.suspended, true);
  assert.equal(report.state, 'suspended');
});

test('M8 adversarial a paused visit keeps the new cell clear and unvisited cells covered', async () => {
  const report = await pauseVisitReport(main, functionBody);
  assert.equal(report.fogCallsSync, true, 'the shroud redraw is not applied from the visited cells');
  assert.equal(report.fogUsesCovers, true, 'fog no longer asks shroudCovers which cells are unvisited');
  assert.equal(report.fogGated, false, 'paintAdventureFog skips the shroud while motion is paused');
  assert.equal(report.adventureGated, false, 'a visit skips the shroud while reduced motion, a hidden tab, a menu, or another view is active');
  assert.equal(report.frameSkipsFx, true, 'a paused frame still runs the live shroud render');
  assert.equal(report.pauseListsHidden, true, 'a hidden tab does not pause adventure motion');
  assert.equal(report.pauseListsMenu, true, 'an open menu does not pause adventure motion');
  assert.equal(report.pauseListsReduced, true, 'reduced motion does not pause adventure motion');
  assert.equal(report.pauseListsView, true, 'a non-adventure view does not pause adventure motion');
  for (const row of shroudCoverRows(shroudCovers)) {
    assert.equal(row.actual, row.expected, row.name);
  }
  for (const row of report.rows) {
    assert.equal(row.paused, true, `${row.name} does not pause adventure motion`);
    assert.equal(row.liveCovered, true, `the live shroud frame left a cell clear before the ${row.name} visit`);
    assert.equal(row.liveStepped, true, `the live shroud frame did not paint before the ${row.name} visit`);
    assert.equal(row.newCellCovered, false, `a visit while ${row.name} left the new cell covered`);
    assert.equal(row.unvisitedCovered, true, `a visit while ${row.name} cleared a cell that is still unvisited`);
    assert.equal(row.firstSlotCovered, false, `a visit while ${row.name} left the first shroud cell covered`);
    assert.equal(row.visitedNeighborCovered, false, `a visit while ${row.name} covered a cell that was already visited`);
    assert.equal(row.laterUnvisitedCovered, true, `a visit while ${row.name} cleared a later unvisited cell`);
    assert.equal(row.particlesStepped, false, `a visit while ${row.name} stepped the particle loop`);
  }
});

test('M8 adversarial route preview keeps current and future segments on worst-case routes', () => {
  const report = routeWorstCase(main, polish, segmentAdventureRoute);
  assert.equal(report.currentCount, 1, 'the route preview dropped data-route-segment="current"');
  assert.equal(report.futureCount, 1, 'the route preview dropped data-route-segment="future"');
  assert.equal(report.currentGuard, 'if (segmented.currentTurnPoints.length >= 2)', 'the current segment attribute is gated by something other than the current step');
  assert.equal(report.futureGuard, 'if (segmented.futureTurnPoints.length >= 2)', 'the future segment attribute is gated by something other than the future step');
  assert.equal(report.currentSelector, true, 'the current route segment selector is gone');
  assert.equal(report.futureSelector, true, 'the future route segment selector is gone');
  for (const route of report.routes) {
    assert.equal(route.currentPoints >= 2, route.currentPaints, `${route.name} dropped the current route segment`);
    assert.equal(route.futurePoints >= 2, route.futurePaints, `${route.name} dropped the future route segment`);
  }
});

test('M8 adversarial shrine, recruit, and gate rewards pulse only the gained resource', () => {
  const report = rewardWorstCase(rewardForAction, main, polish, functionBody);
  for (const row of report.rows) {
    assert.equal(row.marker, row.expectMarker, `${row.name} does not produce a world-space reward`);
    assert.equal(row.text, row.expectText, `${row.name} changed the world-space reward text`);
    assert.deepEqual(row.pulse, row.expectPulse, `${row.name} does not pulse the matching resource chip`);
  }
  assert.equal(report.nullGuards, 1, 'a shrine, recruit, or gate reward is discarded');
  assert.equal(report.skillNull, true, 'the skill-choice guard no longer keeps shrine study');
  assert.equal(report.marksPulse, true, 'a resource gain does not mark the matching chip');
  assert.equal(report.storesReward, true, 'a world-space reward is not stored');
  assert.equal(report.chipKeys, true, 'a resource chip is missing from the pulse loop');
  assert.equal(report.chipPulse, true, 'a resource gain does not pulse the matching chip');
  assert.equal(report.pulseSlot, true, 'the pulse is not stored on the matching resource');
  assert.equal(report.pulseInit, true, 'a resource chip has no pulse slot');
  assert.equal(report.worldReward, true, 'the world-space reward marker is gone');
  assert.equal(report.chipCss, true, 'the matching resource chip has no pulse');
});

test('M8 adversarial hoof, pickup, shrine, and guard stay silent for mute, zero volume, and suspend', async () => {
  const report = await silenceWorstCase({
    arm, applySettings, suspendAudio, resumeAudio, audioCounts, hoofTick, pickupSound, shrineSound, guardWarning,
  });
  for (const [hook, delta] of Object.entries(report.audible)) {
    assert.equal(delta, 1, `${hook} does not play when sound is on`);
  }
  const silent = [
    ['volume is 0', report.volumeZero],
    ['muted', report.muted],
    ['volume "0" and muted true', report.stringZeroAndMuted],
    ['volume "0"', report.stringZero],
    ['audio is suspended', report.suspended],
    ['volume "0", muted true, and audio is suspended', report.allGates],
  ];
  for (const [mode, deltas] of silent) {
    for (const [hook, delta] of Object.entries(deltas)) {
      assert.equal(delta, 0, `${hook} plays when ${mode}`);
    }
  }
  assert.equal(report.suspendedFlag, true, 'audio did not suspend');
  assert.equal(report.state, 'suspended', 'the audio context did not suspend');
});

test('M8 adversarial paused shroud redraw and the hot frame allocate nothing', () => {
  assert.ok(allocationHits('const a = [1];').some(hit => hit.kind === 'array'));
  const rows = redrawAllocationRows(main, fxSource, motionSource, allocationHits, functionBody, hotPathSources);
  for (const row of rows) {
    assert.deepEqual(row.hits, [], `${row.name} allocates ${row.hits.map(hit => `${hit.kind} ${hit.snippet}`).join('; ')}`);
  }
});

test('Adventure overhaul regression checks: mounted hero, natural biome tints, zero feTurbulence fog, bounded icons, and shrine patch', () => {
  const place = sliceBetween(main, 'const placeTraveler = (at) => {', 'const showRoute = route => {');
  assert.match(place, /drawAdventureTraveler\(world,\s*element,/);
  assert.match(place, /mountId:\s*heroMountId/);
  assert.match(place, /onFoot\s*\?/);

  assert.doesNotMatch(polish, /hue-rotate\(188deg\)|hue-rotate\(248deg\)/);
  assert.doesNotMatch(polish, /#world image\[data-biome-tint[^\]]*\][^\n]*hue-rotate/);

  const fog = functionBody(main, 'paintAdventureFog');
  assert.doesNotMatch(fog, /feTurbulence|adventure-shroud-atmosphere/);
  assert.match(fxSource, /bakeCloudShroudOffscreen/);
  assert.match(fxSource, /export function syncCanvasSize\(/);
  assert.match(fxSource, /if \(fx\.width < 1 \|\| fx\.height < 1\)/);
  assert.match(main, /syncCanvasSize\(frameWidth,\s*frameHeight\)/);

  assert.match(main, /grasslands-shrine-patch\.png/);
  assert.match(main, /x:\s*750,\s*\r?\n\s*y:\s*390,\s*\r?\n\s*width:\s*180,\s*\r?\n\s*height:\s*155/);
  assert.equal(fs.existsSync(new URL('../assets/derivatives/adventure-world-maps-clean-20261025/grasslands-shrine-patch.png', import.meta.url)), true);

  const camera = sliceBetween(main, 'function paintAdventureCameraControls(host)', 'function paintTacticalHeroPlaque(host, battle)');
  const quick = sliceBetween(main, 'function paintAdventureQuickAccess(host)', 'function isAdventureReducedMotion()');
  const out = camera.match(/\['camera-out',\s*'Zoom out',\s*('(?:\\'|[^'])*')/);
  const zoomIn = camera.match(/\['camera-in',\s*'Zoom in',\s*('(?:\\'|[^'])*')/);
  const hero = camera.match(/\['camera-hero',\s*'Follow hero',\s*([^,\]]+)/);
  const endDay = quick.match(/\['end-day',\s*'End Day',\s*'Restore daily movement',\s*([^,\]]+)/);
  for (const expr of [out[1], zoomIn[1], hero[1].trim(), endDay[1].trim()]) {
    const d = resolveIcon(expr, main);
    const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+/g) || [];
    let i = 0;
    let x = 0;
    let y = 0;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const track = (px, py) => {
      minX = Math.min(minX, px);
      maxX = Math.max(maxX, px);
      minY = Math.min(minY, py);
      maxY = Math.max(maxY, py);
    };
    while (i < tokens.length) {
      const cmd = tokens[i++];
      if (cmd === 'M' || cmd === 'L') {
        x = Number(tokens[i++]);
        y = Number(tokens[i++]);
        track(x, y);
      } else if (cmd === 'H') {
        x = Number(tokens[i++]);
        track(x, y);
      } else if (cmd === 'V') {
        y = Number(tokens[i++]);
        track(x, y);
      } else if (cmd === 'A') {
        const rx = Number(tokens[i++]);
        const ry = Number(tokens[i++]);
        i += 3;
        const nx = Number(tokens[i++]);
        const ny = Number(tokens[i++]);
        track(nx, ny);
        track((x + nx) / 2 - rx, (y + ny) / 2 - ry);
        track((x + nx) / 2 + rx, (y + ny) / 2 + ry);
        x = nx;
        y = ny;
      }
    }
    assert.ok(minX >= 0 && maxX <= 24 && minY >= 0 && maxY <= 24, `icon ${expr} exceeds 0..24: [${minX}, ${minY}, ${maxX}, ${maxY}]`);
    assert.ok(maxX - minX >= 4 && maxY - minY >= 4, `icon ${expr} too small: ${maxX - minX}x${maxY - minY}`);
  }

  assert.match(fog, /syncVisitedShroud\([^)]*isAdventureReducedMotion\(\)/);
  assert.match(fxSource, /ensureFadePuff/);
  const shrinePulse = polish.match(/@keyframes\s+adventure-shrine-pulse\s*\{([^}]+(?:\{[^}]*\}[^}]*)*)\}/);
  assert.ok(shrinePulse, 'adventure-shrine-pulse exists');
  assert.doesNotMatch(shrinePulse[1], /opacity:\s*0\./, 'shrine stays 100% opaque');
  const advStatusRules = [...polish.matchAll(/#app\[data-view="adventure"\] #scene-ui\.game-status(?!\.adventure-town)\s*\{([^}]+)\}/g)];
  for (const rule of advStatusRules) {
    const topMatch = rule[1].match(/top:\s*(\d+)px/);
    assert.ok(topMatch && Number(topMatch[1]) >= 48, `adventure realm plaque top (${topMatch?.[1]}px) must clear header >= 48px`);
  }
});

test('Workstream 1.1: #adventure-fx is cleared, hidden, and CSS-suppressed off Adventure, and #world resets stale attributes', async () => {
  const fxMod = await import('../src/client/adventure-fx.js?isolated=1');
  assert.equal(typeof fxMod.clearAdventureFx, 'function');
  assert.equal(typeof fxMod.hideAdventureFx, 'function');
  assert.match(polish, /#app:not\(\[data-view="adventure"\]\) #adventure-fx \{\s*display: none !important;\s*\}/);
  const renderStart = main.indexOf('function render(');
  const renderFn = main.slice(renderStart, main.indexOf('\nfunction ', renderStart + 1));
  assert.match(renderFn, /if \(view !== 'adventure'\) hideAdventureFx\(\);/);
  const clearFn = functionBody(main, 'clearWorld');
  assert.match(clearFn, /for \(const attr of \[\.\.\.world\.attributes\]\)/);
  assert.match(clearFn, /attr\.name\.startsWith\('data-'\)/);
  assert.match(clearFn, /world\.setAttribute\('aria-label', 'Campaign scene'\)/);
  assert.match(renderFn, /\$\('world'\)\.setAttribute\('aria-label', screenWorldLabels\[view\]\)/);

  // Behavioral check on hideAdventureFx / clearAdventureFx with a mock canvas element
  let cleared = 0;
  const mockCtx = {
    clearRect: () => { cleared += 1; },
    setTransform: () => {},
  };
  const mockCanvas = {
    width: 1280,
    height: 720,
    hidden: false,
    getContext: () => mockCtx,
  };
  const prevDoc = globalThis.document;
  globalThis.document = {
    getElementById: id => (id === 'adventure-fx' ? mockCanvas : null),
  };
  try {
    fxMod.syncCanvasSize(1280, 720);
    fxMod.hideAdventureFx();
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }
  assert.equal(mockCanvas.hidden, true);
  assert.ok(cleared >= 1, 'clearAdventureFx/hideAdventureFx clears the 2D fx canvas');
});
