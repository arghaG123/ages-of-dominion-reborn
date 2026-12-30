import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import data from '../src/data/reference-data.json' with { type: 'json' };
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import stoneScene from '../src/data/stone-scene.json' with { type: 'json' };
import { kingdomSiteLabel, buildingBenefitSummary } from '../src/client/kingdom-production.js';
import { drawHeroRoom } from '../src/client/hero-room.js';

const ROOT = path.resolve('.');
const readText = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Workstream 5.1: Kingdom clean labels, production/unlock stats, nudged sites, 2-click picker & map progress', () => {
  assert.equal(kingdomSiteLabel('P01'), 'Build Site 1');
  assert.equal(kingdomSiteLabel('P09'), 'Build Site 9');
  assert.equal(kingdomSiteLabel('P17'), 'Build Site 17');
  assert.equal(kingdomSiteLabel('townhall'), 'Town Hall');
  assert.equal(kingdomSiteLabel('walls'), 'Kingdom Walls');

  assert.match(buildingBenefitSummary('farm', 0, 0, data), /^\+0\.55 Food\/s$/);
  assert.match(buildingBenefitSummary('lumber', 0, 0, data), /^\+0\.45 Wood\/s$/);
  assert.match(buildingBenefitSummary('barracks', 0, 0, data), /\+1\s+Army Slot/);
  assert.match(buildingBenefitSummary('barracks', 0, 0, data), /Unlocks\s+/);
  assert.match(buildingBenefitSummary('townhall', 1, 0, data), /Unlocks\s+Bronze Age/);

  const sites = contract.geometry.kingdom.sites;
  const p01 = sites.find(p => p.id === 'P01');
  const p04 = sites.find(p => p.id === 'P04');
  const hall = sites.find(p => p.id === 'townhall');
  assert.deepEqual(p01.rect.slice(0, 2), [2.5, 2.7]);
  assert.deepEqual(p04.rect.slice(0, 2), [5.9, 3.45]);
  assert.ok(hall.rect[1] >= 0.2, 'Town Hall normalized y must be nudged away from top clip edge');
  assert.equal(stoneScene.hall.matrix[0][0], 0.1312);
  assert.ok(stoneScene.hall.matrix[1][2] > 0, 'Town Hall raster y-translation must be >= 0 to avoid clipping');

  const main = readText('src/client/main.js');
  const gameCss = readText('src/client/game.css');
  const polishCss = readText('src/client/polish.css');

  assert.match(main, /plot-lot-stakes/);
  assert.match(main, /kingdom-map-progress/);
  assert.match(main, /data-map-build-timer/);
  assert.match(main, /kingdom-level-badge/);
  assert.match(main, /kingdom-float-tick/);
  assert.match(main, /stepKingdomFloatTicksInPlace/);
  assert.match(main, /build-card-benefit/);
  assert.match(main, /kingdomBuildSite\s*=\s*\(!siteChoices && pickedPlot && pickedPlot\.level === 0 && !pickedPlot\.type && !pickedBusy\)\s*\?\s*selected\s*:\s*''/);

  assert.match(gameCss, /#choices button\[data-choice\^="build-picker-back"\]\s*\{[\s\S]*?grid-column:\s*1 \/ -1/);
  assert.match(polishCss, /#app\[data-view="kingdom"\] #choices > \[data-choice\^="build-picker-back"\][\s\S]*?grid-column:\s*1 \/ -1/);
});

test('Workstream 5.2: #nav enforces <=5 U01-U04 icons while Menu exposes Forge/Market/Story, Objective banner renders cleanly, no drawer Skip tutorial', () => {
  const html = readText('index.html');
  const main = readText('src/client/main.js');
  const polishCss = readText('src/client/polish.css');

  assert.match(html, /<div id="tutorial-banner" hidden role="region" aria-label="Current objective"><\/div>/);
  assert.match(main, /const primaryNav = \['kingdom', 'adventure', 'hero', 'army', 'war'\];/);
  assert.match(main, /\['forge', 'Forge'\], \['market', 'Market'\], \['story', 'Story'\]/);
  assert.match(main, /forge:\s*'ui-forge'/);
  assert.match(main, /market:\s*'ui-market'/);
  assert.match(main, /story:\s*'ui-story'/);
  assert.match(main, /function paintTutorialBanner\(/);
  assert.match(main, /tutorial-dismiss/);
  assert.match(main, /if \(kind === 'settings'\)[\s\S]*?tutorial-toggle/);

  // Ensure generic drawer rendering no longer injects Skip tutorial inside Skills/Forge/Build/Battle drawers
  const renderBlock = main.slice(main.indexOf('function render()'), main.indexOf('function paintTutorialBanner()'));
  assert.doesNotMatch(renderBlock, /Skip tutorial/);

  assert.match(polishCss, /#tutorial-banner\s*\{/);
  assert.match(polishCss, /@media \(max-height: 500px\)[\s\S]*?#nav\s*\{[^}]*flex-direction:\s*column/);
  assert.match(polishCss, /@media \(max-height: 500px\)[\s\S]*?#nav button\.icon-medallion\s*\{[^}]*min-height:\s*48px/);
  assert.match(polishCss, /\.tutorial-banner-dismiss\s*\{[^}]*width:\s*48px;[^}]*height:\s*48px;/);
  assert.match(polishCss, /#adventure-minimap \.minimap-label\s*\{[^}]*bottom:\s*5px;/);
  assert.doesNotMatch(polishCss, /\.adventure-radial-hud\s*\{[^}]*transform:\s*scale\(0\.88\)/);
  assert.match(main, /name\.replace\(\/\\s\*×\\d\+\(\?:\\s\+rank\\s\+\\d\+\)\?\$\/,\s*''\)/);
  assert.match(main, /'data-obstacle-variant':\s*String\(variant\)/);
});

test('Workstream 5.3: Class preview + gold CTA, Hero sockets/XP/Skills/Accessory, Title gate polish', () => {
  const html = readText('index.html');
  const main = readText('src/client/main.js');
  const polishCss = readText('src/client/polish.css');
  const gameCss = readText('src/client/game.css');

  // Hero room panel clearance
  const stubEl = (tag, attrs = {}) => ({ tag, attrs, children: [], setAttribute() {}, append(...nodes) { this.children.push(...nodes); } });
  const stubWorld = stubEl('svg');
  const baseCtx = {
    state: { age: 0, hero: { class: 'warrior', level: 1, xp: 0, equipment: {} } },
    portraitCard: () => null,
    pendingPortrait: () => null,
    cssScale: 1,
    inventoryMode: false,
  };
  const closedLayout = drawHeroRoom(stubWorld, stubEl, { ...baseCtx, panelOpen: false });
  const openLayout = drawHeroRoom(stubWorld, stubEl, { ...baseCtx, panelOpen: true });
  const inventoryLayout = drawHeroRoom(stubWorld, stubEl, { ...baseCtx, inventoryMode: true, panelOpen: true });
  assert.equal(closedLayout.figure.x, 688, 'normal Hero Hall figure pins to the center dais');
  assert.equal(openLayout.figure.x, 470, 'equipment panel shifts the hero by -218px');
  assert.equal(inventoryLayout.figure.x, 376, 'Armory shifts the hero by -312px');
  assert.ok(openLayout.figure.x < closedLayout.figure.x, 'Hero figure shifts left when inspector panel is open');

  assert.match(polishCss, /\.hero-equipment-pillar/);
  assert.match(polishCss, /\.hero-inventory-panel/);
  assert.match(polishCss, /\.hero-codex-workspace/);
  assert.match(polishCss, /#app\[data-view="hero"\] #message\s*\{[\s\S]*?overflow-wrap:\s*anywhere/);

  assert.match(main, /let heroDetailTab = 'skills';/);
  assert.match(main, /const inventoryMode = heroDetailTab === 'inventory' && !classOpen;/);
  assert.match(main, /const codexMode = panelOpen && !selectedHeroSlot && \(heroDetailTab === 'skills' \|\| heroDetailTab === 'spells'\) && !classOpen;/);
  assert.match(main, /\['skills', 'Skills', \(\) => \{ heroDetailTab = 'skills'; selectedHeroSlot = null; setPanel\(true\); render\(\); \}\]/);
  assert.match(main, /class-preview-card/);
  assert.match(main, /class-enter-cta/);
  assert.match(main, /hero-xp-meter/);
  assert.match(main, /hero-dock-progress/);
  assert.match(main, /if \(choiceId === 'inspect:hero'\) return gameIconElement\('ui-story'\)/);
  assert.match(main, /dock-skills-action/);

  assert.match(html, /id="gate-crest"/);
  assert.match(html, /id="gate-title"/);
  assert.match(html, /id="gate-version">v0\.1\.0</);
  assert.doesNotMatch(html, /id="gate-kicker"/);
  assert.doesNotMatch(html, /id="gate-tagline"/);
  assert.match(gameCss, /#gate-crest\s*\{/);
  assert.match(gameCss, /#gate-title\s*\{/);
  assert.match(gameCss, /#gate-version\s*\{/);
  assert.doesNotMatch(main, /No campaign is stored on this device\./);
});
