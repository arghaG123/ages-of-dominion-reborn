import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import data from '../src/data/reference-data.json' with { type: 'json' };
import { camera, coverCamera, focusPointCamera, project, wideBoardCamera, worldViewportWidth } from '../src/client/projection.js';
import { ROLE_SHOWCASE_HEIGHT_TARGETS, showcaseSpriteMetrics, TROOP_VISIBLE_BOUNDS } from '../src/client/visible-size.js';

const main = fs.readFileSync(new URL('../src/client/main.js', import.meta.url), 'utf8');
const polish = fs.readFileSync(new URL('../src/client/polish.css', import.meta.url), 'utf8');
const game = fs.readFileSync(new URL('../src/client/game.css', import.meta.url), 'utf8');
const indexHtml = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const heroRoom = fs.readFileSync(new URL('../src/client/hero-room.js', import.meta.url), 'utf8');
const defense = main.slice(main.indexOf('function defense()'), main.indexOf('function story()'));

test('Adventure map image labels describe the selected campaign world without a stale generated-source claim', () => {
  assert.match(main, /campaignWorld\.title\} campaign world map/);
  assert.doesNotMatch(main, /campaignWorld\.title\} generated campaign world map/);
});

test('class choices use age-matched portraits and bounded V5 crest medallions', () => {
  assert.match(main, /const reviewedPortrait = portraitCard\(id, state\.age\);\s*const card = reviewedPortrait \|\| heroBody\(id, state\.age\) \|\| pendingPortrait\(id, state\.age\);/);
  assert.match(main, /if \(!reviewedPortrait\) img\.className = 'portrait-body-crop';/);
  assert.match(main, /label\.className = 'portrait-choice-label';[\s\S]*?label\.textContent = data\.CLASSES\[id\]\.n;/);
  assert.match(polish, /button\.portrait-choice \.portrait-choice-frame img \{[^}]*object-fit: cover/);
  assert.match(polish, /#scene-ui\.hero button\.portrait-choice \{[^}]*width: 132px; height: 112px; min-width: 48px; min-height: 48px/);
  assert.doesNotMatch(polish, /button\.portrait-choice\[data-current="1"\][^}]*0 0 16px/);
  assert.match(polish, /button\.portrait-choice \.portrait-choice-label \{[^}]*position: static/);
  assert.match(polish, /button\.portrait-choice \.portrait-choice-label \{[^}]*white-space: nowrap/);
});

test('context panel starts at the top when its screen, item or mode changes', () => {
  assert.match(main, /const panelContentKey = JSON\.stringify\(\[[\s\S]*?selectedHeroSlot, forgeSlot, forgePreview, tacticalIntent, defenseTowerId/);
  assert.match(main, /const panelContentChanged = panelContentKey !== lastPanelContentKey;/);
  assert.match(main, /const scroll = viewChanged \|\| panelContentChanged \? 0 : panel\.scrollTop;/);
});

test('resume notice is kept inside the campaign gate and never floats over play controls', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<details id="gate-report" hidden>[\s\S]*?<summary class="gate-util-btn" role="status" aria-label="Away-time report"/);
  assert.match(html, /<button type="button" id="gate-report-dismiss">Dismiss report<\/button>/);
  assert.match(main, /if \(resumeNote && !state\.battle && !state\.defense\) view = 'home';/);
  assert.match(game, /#gate-utilities \{[\s\S]*?position: absolute;/);
  assert.match(game, /\.gate-report-popover \{[\s\S]*?position: absolute;/);
  assert.doesNotMatch(html, /id="resume"/);
  assert.doesNotMatch(polish, /#resume\b/);
});

test('title backdrop stays at native frame scale for sharp raster detail', () => {
  const home = main.slice(main.indexOf('function home()'), main.indexOf("$('world').setAttribute('data-screen', 'home-gate')"));
  assert.match(home, /href: TITLE_BACKDROP,[\s\S]*?x: 0,[\s\S]*?y: 0,[\s\S]*?width: 1376,[\s\S]*?height: 768,[\s\S]*?preserveAspectRatio: 'xMidYMid meet'/);
  assert.doesNotMatch(home, /x: -260,[\s\S]*?width: 1896,[\s\S]*?height: 848/);
});

test('M01 title gate covers the compact landscape viewports without side gutters', () => {
  const frame = main.slice(main.indexOf('function measureFrame()'), main.indexOf('function fitScene()'));
  assert.match(frame, /view === 'home'[\s\S]*?coverCamera\(\[1376, 768\], worldWidth, height\)/);
  for (const [width, height] of [[825, 375], [933, 424]]) {
    const fit = coverCamera([1376, 768], width, height);
    assert.equal(fit.mode, 'cover');
    assert.ok(Math.abs(fit.offset[0]) < 1e-6, `cover is horizontally registered at ${width}x${height}`);
    assert.ok(Math.abs(fit.offset[1] + (768 * fit.scale - height) / 2) < 1e-6, `crop is centered at ${width}x${height}`);
    assert.ok(fit.offset[0] <= 0 && fit.offset[0] + 1376 * fit.scale >= width - 1e-6, `art covers width ${width}`);
    assert.ok(fit.offset[1] <= 0 && fit.offset[1] + 768 * fit.scale >= height - 1e-6, `art covers height ${height}`);
    assert.ok(fit.window[1] > 0 && fit.window[1] + fit.window[3] < 768, `top and bottom crop at ${width}x${height}`);
  }
});
test('M01 gate overlays preserve a playable Continue destination', () => {
  assert.match(main, /const RESUMABLE_SCREENS = new Set\(screens\.filter\(name => !\['home', 'settings', 'help'\]\.includes\(name\)\)\);/);
  assert.match(main, /let lastSavedView = isResumableView\(initial\.view\) \? initial\.view : 'kingdom';/);
  assert.match(main, /const destination = isResumableView\(view\) \? view : lastSavedView;/);
  assert.match(main, /return isResumableView\(lastSavedView\) \? lastSavedView : 'kingdom';/);
  assert.match(main, /if \(state && isResumableView\(view\)\) lastSavedView = view;/);
  assert.match(main, /initial\.view === 'home' \|\| isResumableView\(initial\.view\) \? initial\.view : 'home'/);
});
test('campaign gate title copy keeps restrained shadows for readable lettering', () => {
  assert.match(game, /#gate-title \{[\s\S]*?text-shadow: 0 1px 2px rgba\(0, 0, 0, 0\.9\);/);
  assert.match(game, /\.gate-title-main \{[\s\S]*?drop-shadow\(0 3px 9px rgba\(5, 8, 12, 0\.94\)\)/);
  assert.doesNotMatch(game, /0 0 24px rgba\(201, 163, 91, 0\.45\)/);
});

test('Hero equipment labels stay semantic and visible on the V5 sockets', () => {
  assert.match(main, /node\.setAttribute\('aria-label', `\$\{slotName\[slot\]\}:/);
  assert.match(main, /bonusText\(item\)/);
  assert.match(main, /label\.className = 'hero-slot-label';/);
  assert.match(polish, /#scene-ui\.hero \.hero-slot-label \{[^}]*display: block;/);
  assert.doesNotMatch(polish, /button\[data-hero-slot\]:focus-visible \.hero-slot-label/);
});

test('Hero identity and progress stay in the bottom dock on desktop and compact views', () => {
  assert.match(polish, /#scene-ui\.hero \.copy\.hero-bottom-dock \{[^}]*position: absolute;[^}]*bottom: 12px; left: 50%;/);
  assert.match(polish, /\.hero-bottom-dock > \.hero-dock-stats/);
  assert.match(polish, /\.hero-bottom-dock > \.hero-dock-progress/);
  assert.match(polish, /@media \(max-width: 959px\), \(max-height: 500px\) \{[\s\S]*?\.copy\.hero-bottom-dock \{[\s\S]*?bottom: 4px;/);
  assert.doesNotMatch(main, /heroNote\.dataset\.mobileSummary/);
  assert.match(polish, /\.hero-bottom-dock > \.hero-dock-stats \{\s*grid-column: 1;\s*grid-row: 2;/);
  assert.match(polish, /\.hero-bottom-dock > \.hero-xp-meter \{\s*grid-column: 2;\s*grid-row: 2;/);
  assert.match(main, /statLine\.classList\.add\('hero-dock-stats'\)/);
  assert.match(main, /progressLine\.classList\.add\('hero-dock-progress'\)/);
});

test('Hero V5 codex fills the locked 6C panel and reserves clear responsive space', () => {
  assert.match(polish, /#app\[data-view="hero"\] #stage-field\.panel-open #panel:has\(\.hero-v5-codex\) \{\s*display: grid; grid-template-rows: minmax\(0, 1fr\); top: 64px; right: 24px; bottom: 76px; left: 24px;/);
  assert.match(polish, /#app\[data-view="hero"\] #stage-field\.panel-open #panel:has\(\.hero-v5-codex\) > #choices\.hero-v5-codex \{\s*display: block; width: 100%; height: 100%; min-height: 0; padding: 0; overflow: hidden;/);
  assert.match(polish, /#choices\.hero-v5-codex \.hero-codex-panes \{[\s\S]*?grid-template-columns: minmax\(0, 1\.16fr\) minmax\(0, \.84fr\);/);
  assert.match(polish, /#stage-field\.hero-codex-context #world \{ opacity: 0\.28;/);
  assert.match(polish, /#app\[data-view="hero"\]\[data-class-choice="1"\] #nav \{ display: none !important; \}/);
  assert.match(polish, /#scene-ui\.hero\[data-hero-mode="codex"\] \.hero-equipment-pillar \{ display: none; \}/);
  assert.match(polish, /#scene-ui\.hero\[data-hero-mode="inventory"\] \.hero-inventory-panel \{ bottom: 84px; \}/);
  assert.match(polish, /@media \(max-width: 959px\), \(max-height: 500px\) \{[\s\S]*?top: 52px; right: 8px; bottom: 76px; left: 8px; width: auto;/);
  assert.match(polish, /#scene-ui\.hero\[data-hero-mode="inventory"\] \.hero-inventory-slots button\[data-hero-slot\] \{ width: 73px; height: 55px; min-height: 48px;[^}]*\}/);
  assert.match(main, /const codexOpen = panelOpen && !selectedHeroSlot/);
});

test('short landscape Settings keeps every control visible below the game header', () => {
  assert.match(polish, /@media \(max-height: 500px\) \{[\s\S]*?#scene-ui\.support:not\(\.settings\):has\(\[data-level\]\) \{ inset: 56px auto auto 50%; transform: translateX\(-50%\); max-height: calc\(100% - 114px\); padding: 8px; gap: 2px; \}/);
  assert.match(polish, /#scene-ui\.support:not\(\.settings\):has\(\[data-level\]\) \.support-grid \{ gap: 4px; \}/);
  assert.match(polish, /#scene-ui\.support:not\(\.settings\):has\(\[data-level\]\) article \{ padding: 6px 10px; \}/);
  assert.match(polish, /@media \(max-height: 500px\) \{[\s\S]*?#scene-ui\.support\.settings \{ inset: 58px 72px 10px 72px;/);
  assert.match(main, /'settings-audio'/);
  assert.match(main, /'settings-motion'/);
});

test('Settings exposes local graphics quality, honest language support, save state and a return action', () => {
  assert.match(main, /const GRAPHICS_QUALITY_KEY = 'aod\.reborn\.graphics-quality\.v1';/);
  assert.match(main, /graphicsSelect\.addEventListener\('change', \(\) => setGraphicsQuality\(graphicsSelect\.value\)\);/);
  assert.match(main, /GRAPHICS_QUALITY_VALUES\.includes\(value\)/);
  assert.match(main, /languageSelect\.disabled = true;/);
  assert.match(main, /English is the only in-game language currently available\./);
  assert.match(main, /localSave\.dataset\.saveState = saveKind;/);
  assert.match(main, /'settings-open-saves'/);
  assert.match(main, /'settings-back'/);
  assert.match(main, /settingsReturnView = screens\.includes\(returnTo\) && returnTo !== 'settings' \? returnTo : 'kingdom';/);
  assert.match(main, /view = screens\.includes\(settingsReturnView\) && settingsReturnView !== 'settings' \? settingsReturnView : 'kingdom';/);
  assert.match(main, /if \(name === 'settings'\) openSettings\(view\)/);
  assert.match(main, /openSettings\('home'\)/);
  assert.match(polish, /html\[data-graphics-quality="medium"\] #world image/);
  assert.match(polish, /html\[data-graphics-quality="low"\] #world image \{ image-rendering: crisp-edges; \}/);
  assert.match(polish, /#scene-ui\.support\.settings \.settings-options \{ grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
});

test('army formation cards show rank once as stars and keep the full unit label visible', () => {
  assert.ok(main.includes("const caption = fullCaption.replace(/ rank \\d+$/, '');"));
  assert.match(main, /card\.setAttribute\('aria-label', `\$\{caption\}\. Rank \$\{stack\.rank\} of 4 stars\.`\);/);
  assert.match(main, /if \(attrs\['data-stack-caption'\]\) span\.className = 'roster-unit-label';/);
  assert.match(polish, /\.roster-unit-label \{[^}]*overflow-wrap: break-word; word-break: normal; text-overflow: clip; white-space: normal; line-height: 1\.08/);
  assert.match(polish, /#board \.board-row\[data-army-row="roster"\] \{[^}]*justify-content: flex-start;[^}]*overscroll-behavior-x: contain;/);
  assert.match(polish, /#board \.board-row\[data-army-row="roster"\]::-webkit-scrollbar-thumb \{[^}]*background: #bfa779/);
});

test('Hero mode uses its own Hall and codex controls without a second inspector shortcut', () => {
  assert.match(main, /detailActions\[view\] && view !== 'hero'/);
  assert.match(main, /\['equipment', 'Equipment'/);
  assert.match(main, /\['skills', 'Skills'/);
  assert.match(main, /\['spells', 'Spellbook'/);
});

test('Hero V5 selection has a bounded portrait roster, stat chips, growth bars and one gold entry action', () => {
  assert.match(main, /portraitFrame\.className = 'portrait-choice-frame'/);
  assert.match(main, /node\.append\(portraitFrame, label\)/);
  assert.match(main, /previewStats\.className = 'class-stat-grid'/);
  assert.match(main, /previewGrowth\.className = 'class-growth-list'/);
  assert.match(main, /classTag\.textContent = String\(cls\.d \|\| 'Hero'\)/);
  assert.match(main, /previewArmy\.className = 'class-starting-army'/);
  assert.match(main, /spellModeToggle\.classList\.add\('class-spell-learning-toggle'\)/);
  assert.match(main, /previewBody\.append\(previewHeading, previewDesc, previewStats, previewGrowth, previewSpell, previewArmy\)/);
  assert.match(main, /previewCard\.append\(previewBody, spellModeToggle, enterBtn\)/);
  assert.match(main, /if \(classOpen\) \{\s*host\.replaceChildren\(left, mid, right\);\s*return;/);
  assert.match(polish, /\.portrait-choice-label \{\s*position: static/);
  assert.match(polish, /\.class-growth-track i \{ display: block; height: 100%;/);
  assert.match(polish, /\.class-preview-card \.class-enter-cta \{[^}]*background: linear-gradient\(180deg/);
  assert.match(polish, /#scene-ui\.hero\[data-hero-mode="selection"\] \.hero-selection-nameplate/);
});

test('Defense removes completed deployment actions and never labels an undeployed stack as deployed', () => {
  assert.match(defense, /if \(!session\.heroDeployed\) \{\s*\$\('choices'\)\.append\(button\(defensePad \?/);
  assert.match(defense, /if \(!session\.armyDeployed\) \{\s*for \(const stack of state\.army\)/);
  assert.doesNotMatch(defense, /session\.armyDeployed \? 'Deployed — '/);
  assert.doesNotMatch(defense, /Deploy hero — already on the field/);
});

test('Tactical setup shows the real two-sided force while only allied stacks can be moved', () => {
  assert.match(main, /for \(const stack of battle\.stacks\.filter\(item => !item\.dead && item\.count > 0\)\)/);
  assert.match(main, /const isAlly = alliedIds\.has\(stack\.id\);/);
  assert.match(main, /: document\.createElement\('div'\);/);
  assert.match(main, /Opponent formation: \$\{name\}\. Fixed at/);
  assert.match(main, /isAlly \? \(swapTarget \? 'Swap out' : isPlaced \? 'Placed' : 'Ready'\) : 'Opponent'/);
  assert.match(polish, /\.deployment-card\[data-side="e"\] \{ border-color: #b97865; border-bottom-color: #b97865; \}/);
});

test('short-landscape deployment keeps its roster strip and 48px actions in separate rows', () => {
  assert.match(polish, /#app\[data-view="tactical"\] #scene-ui\.game-status\.battle-deployment \{ inset: auto 8px 8px auto; width: min\(304px, 37vw\); max-width: calc\(100vw - 16px\); max-height: calc\(100dvh - 64px\); overflow-y: auto; overscroll-behavior: contain; grid-template-columns: minmax\(0, 1fr\); grid-template-rows: auto auto auto;/);
  assert.match(polish, /\.deployment-card-copy strong \{ font-size: 10px; white-space: normal; text-overflow: clip; \}/);
  assert.match(polish, /\.deployment-instructions \{ grid-column: 1; grid-row: 2; font-size: 12px; \}/);
  assert.match(polish, /\.deployment-roster \{ grid-column: 1; grid-row: 3; max-width: 100%; \}/);
  assert.match(polish, /\.deployment-actions \{ grid-column: 1; grid-row: auto; display: grid; grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);/);
  assert.match(polish, /\.deployment-actions button \{ min-width: 48px; min-height: 48px; padding: 4px 3px; font-size: 12px;/);
});

test('Hero skills and spellbook have separate, compact and accessible workspaces', () => {
  assert.match(main, /let heroDetailTab = 'skills';/);
  assert.match(main, /tabs\.setAttribute\('aria-label', 'Hero detail views'\)/);
  assert.match(main, /node\.setAttribute\('aria-pressed', String\(id === heroDetailTab\)\)/);
  assert.match(main, /treePane\.className = 'hero-skill-tree-pane';/);
  assert.match(main, /spellPane\.className = 'hero-spellbook-pane';/);
  assert.match(main, /skills\.className = 'hero-skill-path-cards';/);
  assert.match(main, /spellGrid\.className = 'hero-sigil-grid hero-spell-grid';/);
  assert.match(main, /inspect\.dataset\.skillOffer = offered \? 'available' : 'not-offered';/);
  assert.match(main, /effect\.textContent = heroSkillRankEffect\(id, level\)/);
  assert.match(main, /pips\.className = 'hero-skill-pips'/);
  assert.match(main, /className = 'hero-skill-offer'/);
  assert.match(main, /if \(codexMode\) modes\.push\(\['commander', 'Details'/);
  assert.match(main, /if \(heroCommanderDetailsOpen\) \{\s*const footer = document\.createElement\('section'\)/);
  assert.match(main, /mode\.setAttribute\('aria-expanded', String\(heroCommanderDetailsOpen\)\)/);
  assert.match(main, /4\.2% per morale point, capped at 12\.6%/);
  assert.match(main, /ruleSummary\.textContent = 'Full rule'/);
  assert.doesNotMatch(main, /heroDetailTab === 'spells' && panelOpen && !selectedHeroSlot && terrainFile/);
  assert.match(main, /const stateLabel = feedback === 'wisdom' \? `WIS/);
  assert.match(main, /spellEffect\(id, stats\.pow\)/);
  assert.match(polish, /\.hero-skill-path-cards \{ display: grid; grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(polish, /\.hero-spellbook-pane \.hero-spell-grid \{ display: grid; grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(polish, /\.hero-spellbook-pane \.hero-spell-grid button\.sigil \.game-ui-icon[^}]*border-radius: 50%/);
  assert.match(polish, /\.hero-spellbook-pane \.hero-spell-grid button\.sigil \.sigil-name[^}]*line-height: 1\.2/);
  assert.match(polish, /\.hero-spellbook-pane \.hero-spell-grid button\.sigil \.sigil-lock-badge/);
  assert.match(polish, /\.hero-skill-pips i\[data-active="true"\]/);
  assert.match(polish, /\.hero-skill-offer button \{ min-width: 48px; min-height: 48px;/);
  assert.match(polish, /grid-template-rows: 48px auto auto/);
  assert.match(polish, /grid-template-rows: 32px auto auto/);
});

test('Forge opens its M22 recipe panel with four quality tiers and a reachable six-slot rail', () => {
  assert.match(polish, /#scene-ui\.support:has\(\[data-war-mode\]\) \.support-grid \{[^}]*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(main, /choiceHeading\('Forge menu'\)/);
  assert.match(main, /for \(let qualityIndex = 0; qualityIndex <= 3; qualityIndex \+= 1\)/);
  assert.match(main, /choice\.dataset\.forgeQualityLocked = 'true'/);
  assert.match(main, /Requires Armory level \$\{requiredArmory\}/);
  assert.match(main, /if \(view === 'forge' && \(forgePreview \|\| viewChanged\)\) setPanel\(true\);/);
  assert.match(polish, /#app\[data-view="forge"\] #panel \{\s*top: 78px;\s*right: 162px;\s*bottom: 78px;/);
  assert.match(polish, /#scene-ui\.forge \.forge-slots \{[^}]*grid-template-columns: repeat\(2, 62px\)/);
  assert.match(polish, /#app\[data-view="forge"\] #choices > button\[data-forge-quality-current="true"\]/);
  assert.match(polish, /#app\[data-view="forge"\] #choices > button\[data-forge-quality-locked="true"\]/);
  assert.match(main, /dock && !\$\('panel'\)\.classList\.contains\('open'\)/);
  assert.match(main, /forge-return-kingdom/);
  assert.match(main, /dataset\.forgeActionOnly = String\(forgeActionOnly\)/);
  for (const width of [825, 933, 1280]) {
    const panelWidth = Math.min(304, width * 0.27);
    const panelLeft = width - 162 - panelWidth;
    const railLeft = width - 12 - 142;
    assert.ok(panelLeft + panelWidth < railLeft, `Forge recipe panel clears gear-slot rail at ${width}px`);
  }
});
test('short landscape keeps home actions at 48px and fits the menu destination grid', () => {
  assert.match(game, /@media \(max-height: 500px\) \{[\s\S]*?#gate-actions button\.gate-primary-btn \{[\s\S]*?min-height: 48px;/);
  assert.match(game, /@media \(max-height: 500px\) \{[\s\S]*?#gate-actions button\.gate-nav-link \{[\s\S]*?min-height: 48px;/);
  assert.match(game, /@media \(max-height: 500px\) \{[\s\S]*?\.gate-util-btn \{[\s\S]*?min-height: 48px;/);
  assert.match(main, /panel\.dataset\.sheet = menuSheet \? 'menu' : resourceSheet \? 'resources' : siteChoices \? 'sites' : kingdomActionSheet \? 'kingdom-actions' : kingdomBuildSite \? 'kingdom-build' : view === 'market' \? 'market-inspector' : view === 'kingdom' && state\?\.plots\.some\(plot => plot\.id === selected\) \? 'kingdom-building' : view === 'defense' \? \(state\?\.defense \? 'defense-session' : 'defense-preparation'\) : 'content';/);
  assert.match(main, /startChoice\.classList\.add\('defense-start-action'\)/);
  assert.match(polish, /#panel\[data-sheet="defense-preparation"\] #panel-close \{ position: absolute; top: 8px; right: 8px; z-index: 11; margin: 0; \}/);
  assert.match(polish, /#panel\[data-sheet="defense-preparation"\] \{ display: flex; flex-direction: column; overflow: hidden; \}/);
  assert.match(polish, /#panel\[data-sheet="defense-preparation"\] #choices \{ flex: 1 1 auto; min-height: 0; overflow-y: auto;/);
  assert.match(polish, /#panel\[data-sheet="defense-preparation"\] #choices > \.defense-start-action \{ position: sticky; top: 0;/);
  assert.match(polish, /#panel\[data-sheet="defense-preparation"\] #choices > \.defense-start-action \{[^}]*background-image: linear-gradient\(#58482b, #2c2419\)/);
  assert.match(polish, /#panel\[data-sheet="defense-preparation"\] #choices > \[data-choice="tutorial-toggle"\] \{ display: none; \}/);
  assert.match(polish, /#panel\[data-sheet="menu"\] #choices \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(polish, /#panel\[data-sheet="menu"\] #choices > button \{ min-width: 0; min-height: 48px;/);
  assert.match(polish, /#scene-ui\.support:has\(\[data-market-good\]\) \.support-grid \{ grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(polish, /#scene-ui\.support:has\(\[data-market-good\]\) article > button \{ min-width: 0; min-height: 48px;/);
});

test('saved campaign gate groups its approved primary, secondary, and utility actions without World preview', () => {
  assert.match(game, /\.gate-left \{[\s\S]*?width: min\(420px, 46%\);/);
  assert.match(game, /\.gate-primary-wrap \{[\s\S]*?clip-path: polygon\(/);
  assert.match(game, /#gate-actions button\.gate-nav-link \{[\s\S]*?background: transparent;/);
  assert.match(indexHtml, /id="gate-utilities"[\s\S]*?data-choice="open-settings"[\s\S]*?data-choice="toggle-audio"[\s\S]*?id="gate-report"/);
  assert.match(main, /makePrimary\('Continue', `\$\{ageName\} · Day \$\{state\.day\}`, 'continue', 'ui-play'/);
  assert.match(main, /makeSecondary\('New Campaign', 'new-campaign', 'nav-war'/);
  assert.match(main, /makeSecondary\('Load Game', 'open-load', 'ui-story'/);
  const gateFn = main.slice(main.indexOf('function paintGate()'), main.indexOf('function home()'));
  assert.doesNotMatch(gateFn, /open-world-preview/);
});

test('Defense preparation opens one inspector start action without cloning it into the dock', () => {
  assert.match(defense, /const startChoice = button\(defensePlan === 'endless' \? 'Start Endless' : 'Start Campaign Siege',[\s\S]*?defensePlan === 'endless' \? 'start-endless' : 'start-siege'\);/);
  const prepare = main.slice(main.indexOf('function prepareDefense('), main.indexOf('function startDefense('));
  assert.match(prepare, /setPanel\(true\);/);
});

test('Forge workpiece has an anvil-aligned pose, six accessible slots and a compact action inspector', () => {
  const paint = main.slice(main.indexOf('function paintForge('), main.indexOf('function mountForgeChrome('));
  assert.match(paint, /'data-forge-preview': previewRole/);
  assert.match(paint, /Crafting preview; this weapon is not owned yet/);
  assert.match(paint, /forgeWeaponPreviewPose\(previewItem\.age\)/);
  assert.ok(paint.includes('transform: `rotate(${pose.rotation} ${pose.x + pose.width / 2} ${pose.y + pose.height / 2})`'));
  assert.doesNotMatch(paint, /data-forge-hero|data-ground.*forge-hero-shadow/);
  assert.match(polish, /#scene-ui\.forge \.copy \{\s*left: 72px;\s*right: auto;\s*top: 72px;\s*width: min\(320px, calc\(100% - 760px\)\)/);
  assert.match(polish, /#scene-ui\.forge \.forge-slots \{[^}]*left: clamp\(400px, 31vw, 460px\);/);
  assert.match(polish, /#scene-ui\.forge \.forge-inventory\[data-empty="true"\] \{ display: none; \}/);
  assert.match(polish, /#scene-ui\.forge \.forge-inventory \{[\s\S]*?height: auto;\s*max-height: min\(190px, calc\(100% - 240px\)\);[\s\S]*?grid-template-rows: auto auto;/);
  assert.match(polish, /#scene-ui\.forge:has\(\.forge-inventory\[data-empty="false"\]\) \.copy \{ display: none; \}/);
  assert.match(polish, /#scene-ui\.forge \.forge-inventory-grid \{[\s\S]*?max-height: 120px;/);
  assert.match(polish, /#app\[data-view="forge"\] #dock \{\s*inset: 72px 12px auto auto;[^}]*height: auto;[^}]*max-height: calc\(100% - 140px\);/);
  assert.match(polish, /#scene-ui\.forge \.copy p\[data-forge-inventory-status\] \{ display: none; \}/);
});

test('compact Story rival choices stay above navigation, clear #nav, and include portraits and traits', () => {
  assert.match(polish, /#scene-ui\.support:has\(\.journal-tabs\):not\(:has\(\.journal-objectives\)\) > \.journal-rival-chooser \{[\s\S]*?top: 146px;[\s\S]*?left: 82px;[\s\S]*?height: auto;[\s\S]*?bottom: auto;[\s\S]*?overflow-y: auto;/);
  assert.match(polish, /\.journal-rival-chooser \.journal-rival-choices button\.journal-rival-card \{[\s\S]*?display: flex;[\s\S]*?min-height: 54px;/);
  assert.match(main, /const RIVAL_TRAITS = \{/);
  assert.match(main, /RIVAL_PORTRAITS\[name\]/);
  assert.match(main, /card\.classList\.add\('journal-rival-card'\)/);
  const twoColSixCardsHeight = 3 * 54 + 2 * 8 + 24 + 22 + 8;
  assert.ok(twoColSixCardsHeight <= 720 - 146 - 70, `2-column rival chooser (${twoColSixCardsHeight}px) fits comfortably on desktop 720p`);
});

test('M25 Story HUD preserves top header chrome, clears #nav, and keeps compact framing', () => {
  assert.match(main, /storyHeaderTitle\(state, data\)/);
  assert.match(main, /\['quests', 'Objectives'\]/);
  assert.match(main, /tabs\.append\(button\('Settings',[\s\S]*?head\.append\(tabs\);/);
  assert.match(main, /button\('Settings',\s*\(\) => openSettings\(view\)/);
  assert.doesNotMatch(polish, /#app\[data-view="story"\] > header h1/, 'Story must not float h1 mid-sky');
  assert.doesNotMatch(polish, /#app\[data-view="story"\] > header #resources/, 'Story must not detach #resources');
  assert.match(polish, /#app\[data-view="story"\] #scene-ui\.support:has\(\.journal-tabs\):not\(:has\(\.journal-objectives\)\) > header\.story-header \{[^}]*position: fixed;[^}]*top: 66px;\s*left: 84px;/);
  assert.match(polish, /#app\[data-view="story"\] #scene-ui\.support:has\(\.journal-tabs\):not\(:has\(\.journal-objectives\)\) \.journal-tabs \{[^}]*position: fixed;[^}]*top: 66px;[^}]*right: 18px;/);
  assert.match(polish, /#scene-ui\.support:has\(\.journal-tabs\):has\(\.journal-objectives\) > header\.story-header \{[^}]*position: static;/);
  assert.match(polish, /#scene-ui\.support:has\(\.journal-tabs\):has\(\.journal-objectives\) > header\.story-header \.journal-tabs \{[^}]*position: static;/);
  assert.match(polish, /:has\(\.journal-tabs\):has\(\.journal-objectives\) \.journal-rival-chooser \{\s*display: none;/);
  assert.match(polish, /@media \(max-width: 1000px\) \{[\s\S]*?#app\[data-view="story"\] #scene-ui\.support:has\(\.journal-tabs\):not\(:has\(\.journal-objectives\)\) > header\.story-header \{\s*top: 54px;\s*left: 84px;/);
  assert.match(polish, /\.journal-tabs \{[^}]*position: fixed;[^}]*top: 66px;[^}]*right: 18px;/);
});

test('opening a side panel keeps the scene fitted to the whole stage', () => {
  assert.equal(worldViewportWidth(1280, 920, true), 1280);
  assert.equal(worldViewportWidth(920, 560, true, 1280), 1280);
  assert.equal(worldViewportWidth(1280, 1280, false), 1280);
});

test('Chapter IV story background uses its generated Divided Gate scene asset', () => {
  assert.match(main, /'assets\/production\/production-12-20261003\/images\/03-supporting-chapter-3\.png',\s*'assets\/derivatives\/visual-repair-20261020\/scenes\/story-chapter-4-divided-gate-v2\.png',\s*'assets\/production\/production-12-20261003\/images\/05-supporting-chapter-5\.png'/);
  assert.equal(fs.existsSync(new URL('../assets/derivatives/visual-repair-20261020/scenes/story-chapter-4-divided-gate-v2.png', import.meta.url)), true);
});

test('Adventure camera fits the full map and clears obsolete edge darkening', () => {
  const frame = main.slice(main.indexOf('function measureFrame()'), main.indexOf('function fitScene()'));
  assert.match(frame, /const cameraWidth = view === 'adventure' && panelOpen \? width : worldWidth;/);
  assert.match(frame, /wideBoardCamera\(sourceSize, cameraWidth, height, boardTop, boardBottom\)/);
  assert.match(frame, /stage\.style\.backgroundImage = '';/);
  assert.match(frame, /terrain\.style\.maskImage = '';/);
  assert.match(frame, /delete stage\.dataset\.adventureEdgeBackdrop;/);
  assert.doesNotMatch(frame, /northEdgeSafe|safeOffsetY/);
  const fog = main.slice(main.indexOf('function paintAdventureFog('), main.indexOf('function placeAdventureRoutePill('));
  assert.match(fog, /syncVisitedShroud\(shroudPolys,\s*state\?\.adventureWorldId \|\| '',\s*exploredPts/);
  assert.doesNotMatch(fog, /feTurbulence|adventure-shroud-atmosphere|adventure-radial-veil/);
  const fx = fs.readFileSync(new URL('../src/client/adventure-fx.js', import.meta.url), 'utf8');
  assert.match(fx, /function bakeCloudShroudOffscreen\(\)/);
  assert.match(fx, /ctx\.drawImage\(shroudCanvas,\s*0,\s*0,\s*fx\.width,\s*fx\.height\)/);
});

test('Adventure camera follows the hero without exposing blank space beside an open inspector', () => {
  const source = contract.geometry.adventure.sourceSize;
  const geometry = contract.geometry.adventure;
  const hero = project(geometry.worldToSource, [8.5, 8.5]);
  for (const [stageWidth, height, visibleWidth] of [[825, 375, 545], [933, 424, 600], [1280, 720, 922]]) {
    const fit = focusPointCamera(source, stageWidth, height, visibleWidth, hero, 0.5);
    const right = fit.offset[0] + source[0] * fit.scale;
    const bottom = fit.offset[1] + source[1] * fit.scale;
    const heroX = hero[0] * fit.scale + fit.offset[0];
    assert.ok(fit.offset[0] <= 0 && fit.offset[0] + 1e-6 >= stageWidth - source[0] * fit.scale);
    assert.ok(fit.offset[1] <= 0 && fit.offset[1] + 1e-6 >= height - source[1] * fit.scale);
    assert.ok(right >= stageWidth - 1e-6, `right edge covers ${stageWidth}px stage`);
    assert.ok(bottom >= height - 1e-6, `bottom edge covers ${height}px stage`);
    assert.ok(Math.abs(heroX - visibleWidth * 0.7) < 1e-6, `hero stays in the visible 70% play area for ${visibleWidth}px field`);
  }
});

test('short Adventure inspector keeps its movement actions inside the visible panel', () => {
  assert.match(polish, /@media \(max-height: 400px\) \{[\s\S]*?#app\[data-view="adventure"\] #stage-field\.panel-open #panel \{ bottom: 40px; \}/);
});

test('Kingdom inspector and navigation follow the M06 focused scene composition', () => {
  assert.match(polish, /#app\[data-view="kingdom"\] #nav \{[\s\S]*?position: fixed;[\s\S]*?inset: 50% auto auto 12px;[\s\S]*?flex-direction: column/);
  assert.match(polish, /#app\[data-view="kingdom"\] #nav button\.icon-medallion \{[\s\S]*?min-height: 48px/);
  assert.match(polish, /#app\[data-view="kingdom"\] #nav button\.icon-medallion::after \{[\s\S]*?content: attr\(aria-label\)/);
  assert.match(polish, /#app\[data-view="kingdom"\] #panel \{[\s\S]*?bottom: 12px;[\s\S]*?left: 50%;[\s\S]*?width: min\(560px, calc\(100vw - 96px\)\)/);
  assert.match(polish, /#app\[data-view="kingdom"\] #choices \{[\s\S]*?grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(polish, /@media \(max-height: 500px\) \{[\s\S]*?#app\[data-view="kingdom"\] #nav \{ top: 52px; left: 8px; transform: none; \}/);
});

test('Kingdom bottom inspector does not reserve a false side-panel inset for scene labels', () => {
  const frame = main.slice(main.indexOf('function measureFrame()'), main.indexOf('function fitScene()'));
  assert.match(frame, /const sidePanelOpen = panelOpen && view !== 'kingdom';/);
  assert.match(frame, /const inset = sidePanelOpen \? panel\.getBoundingClientRect\(\)\.width \+ 8 : 0;/);
  assert.match(frame, /worldViewportWidth\(rect\.width, width, sidePanelOpen, window\.innerWidth\)/);
  assert.match(frame, /const cameraWidth = view === 'adventure' && panelOpen \? width : worldWidth;/);
});

test('short-wide map scenes keep all Adventure, Tactical and Defense board corners in view', () => {
  for (const mode of ['adventure', 'tactical', 'defense']) {
    const geometry = contract.geometry[mode];
    const corners = [[0, 0], [geometry.cols, 0], [geometry.cols, geometry.rows], [0, geometry.rows]];
    const boardYs = corners.map(point => project(geometry.worldToSource, point)[1]);
    const boardTop = Math.min(...boardYs);
    const boardBottom = Math.max(...boardYs);
    for (const [width, height] of [[825, 375], [933, 424]]) {
      const fit = wideBoardCamera(geometry.sourceSize, width, height, boardTop, boardBottom);
      assert.ok(Math.abs(geometry.sourceSize[0] * fit.scale - width) < 1e-6, `${mode} ${width}x${height} scene fills the width without side gutters`);
      assert.ok(Math.abs(fit.offset[0]) < 1e-6, `${mode} ${width}x${height} remains horizontally registered to the terrain`);
      for (const [x, y] of corners) {
        const [sourceX, sourceY] = project(geometry.worldToSource, [x, y]);
        const screenX = sourceX * fit.scale + fit.offset[0];
        const screenY = sourceY * fit.scale + fit.offset[1];
        assert.ok(screenX >= 0 && screenX <= width, `${mode} ${width}x${height} x corner ${x},${y} remains visible`);
        assert.ok(screenY >= 0 && screenY <= height, `${mode} ${width}x${height} y corner ${x},${y} remains visible`);
      }
    }
    assert.deepEqual(wideBoardCamera(geometry.sourceSize, 1280, 720, boardTop, boardBottom), camera(geometry.sourceSize, 1280, 720));
  }
});

test('Adventure town guidance clears #nav and separates the bottom town card from the Boot dock button', () => {
  assert.match(main, /sceneStatus\(campaignWorld\?\.title \|\| 'Beyond the gates',[\s\S]*?'adventure-town'\);/);
  assert.match(polish, /#app\[data-view="adventure"\] #scene-ui\.game-status\.adventure-town \{ left: 78px; width: min\(340px, calc\(100vw - 96px\)\);/);
  assert.match(polish, /#app\[data-view="adventure"\] #scene-ui\.game-status\.adventure-town \{ left: 72px; top: 58px; width: min\(340px, calc\(100vw - 90px\)\);/);
  assert.match(polish, /#app\[data-view="adventure"\]\[data-adventure-town="1"\] \.adventure-edge-stack \{ left: 50%; transform: translateX\(-58%\); bottom: 8px; width: min\(216px, calc\(100vw - 610px\)\); \}/);
  assert.match(polish, /#app\[data-view="adventure"\]\[data-adventure-town="1"\] #dock \{ left: auto; right: 244px; bottom: 8px; \}/);
});

test('settlement results clear floating battle labels behind the result card', () => {
  assert.match(polish, /#stage-field:has\(#scene-ui\.combat-result\) #labels \{ visibility: hidden; \}/);
});

test('Army Codex gives all eight creatures legible, age-gated, informational choices', () => {
  const paint = main.slice(main.indexOf('function paintArmy()'), main.indexOf('function army()'));
  assert.equal(Object.keys(data.CREATURES).length, 8);
  assert.match(paint, /for \(const \[type, creature\] of Object\.entries\(data\.CREATURES\)\)/);
  assert.match(paint, /const earliestAge = data\.AGES\.findIndex\(\(_, age\) => dwellingPool\(data, age\)\.includes\(type\)\);/);
  assert.match(paint, /recruitment remains at eligible dwellings\./);
  assert.match(paint, /if \(subject\.kind === 'role' && subject\.age === state\.age\) \{/);
  assert.match(paint, /name\.textContent = codexCompactNames\[creature\.n\] \|\| creature\.n;/);
  assert.match(paint, /name\.title = creature\.n;/);
  assert.match(polish, /army-codex-creature img \{[^}]*border-radius: 50%; background: radial-gradient/);
  assert.match(polish, /#board \.army-codex-creature \{[^}]*min-width: 48px; min-height: 48px/);
  assert.match(polish, /#board \.army-codex-creature span \{[^}]*font-size: 12px/);
});

test('Army desktop layout follows the M24 scene-and-overlay composition while short landscape reflows panels', () => {
  assert.match(polish, /#board\[data-army-layout="screen"\] \{[^}]*grid-template-columns: minmax\(0, 1fr\); grid-template-rows: minmax\(0, 1fr\); padding: 78px 24px 88px 78px;/);
  assert.match(polish, /#board \.army-showcase-units \{[^}]*width: min\(100%, 400px\);[^}]*margin: 0 auto/);
  assert.match(polish, /#board \.army-showcase-unit img \{[^}]*max-height: 210px/);
  assert.match(polish, /#app\[data-view="army"\] #dock \{ left: 50%; right: auto; bottom: 14px; transform: translateX\(-50%\);/);
  assert.match(polish, /\.army-creature-codex \{ position: absolute; z-index: 5; top: 72px; right: 12px;[^}]*width: min\(176px, 13vw\); height: min\(320px, calc\(100% - 72px - min\(344px, 48vh\) - 18px\)\)/);
  assert.match(polish, /\.roster-inspector \{ position: absolute; z-index: 5; right: 12px; bottom: 12px; width: min\(308px, 22\.5vw\); height: auto; max-height: min\(344px, 48vh\);/);
  assert.match(polish, /#board \.army-roster-shelf \{ position: absolute; z-index: 4; left: 72px; bottom: 80px;/);
  assert.match(polish, /@media \(min-height: 501px\) \{\s*#board \.army-roster-shelf::after \{ display: none; \}\s*#board \.army-roster-shelf \.board-row\[data-army-row="roster"\] \{ gap: 4px; padding-left: 0; \}\s*#board \.army-roster-shelf \.board-row\[data-army-row="roster"\] \.board-card \{ flex-basis: clamp\(92px, 8\.2vw, 118px\); \}/);
  assert.match(polish, /#board \.army-roster-shelf \.board-row\[data-army-row="roster"\] \.board-card img \{[^}]*border-radius: 50%;[^}]*object-fit: contain/);
  assert.match(polish, /@media \(max-height: 500px\) \{[\s\S]*?#board\[data-army-layout="screen"\] \{ padding: 4[68]px 10px [46]px 72px;/);
  assert.match(polish, /@media \(max-height: 500px\) \{[\s\S]*?#board \.army-roster-shelf \{ position: relative; left: auto; bottom: auto; width: auto; height: 92px;/);
  assert.match(polish, /#board \.army-creature-codex \{ position: static; right: auto; top: auto;/);
  assert.match(polish, /#board \.roster-inspector \{ position: static; right: auto; bottom: auto;/);
});

test('Army roster shelf has room for four actual formations at desktop size', () => {
  assert.match(polish, /#board \.army-roster-shelf \{[^}]*width: min\(460px, calc\(100vw - 90px\)\)/);
  const shelfWidth = 460;
  const innerWidth = shelfWidth - 20;
  const cardWidth = Math.min(118, Math.max(92, 1280 * 0.082));
  const fourCardsWidth = cardWidth * 4 + 4 * 3;
  assert.ok(fourCardsWidth <= innerWidth, `${fourCardsWidth}px of cards must fit inside ${innerWidth}px of shelf content`);
});

test('M23 Hero inventory binds real carried items to six equipment slots and item actions', () => {
  assert.match(main, /heroDetailTab === 'inventory' && !classOpen/);
  assert.match(main, /GEAR_SLOTS\.forEach\(\(slot, index\) =>/);
  assert.match(main, /socket\.dataset\.slotNumber = String\(index \+ 1\)/);
  assert.match(main, /back\.setAttribute\('aria-label', 'Back to Hero details'\)/);
  assert.match(main, /function visibleHeroInventoryItems\(filter = heroInventoryFilter\)/);
  assert.match(main, /filterHeroInventoryItems\(state\?\.inventory, filter\)/);
  assert.match(main, /function currentVisibleHeroInventoryItem\(expectedId\)/);
  assert.match(main, /currentHeroInventoryItem\(visibleHeroInventoryItems\(\)\)/);
  assert.match(main, /for \(const item of visibleItems\)/);
  assert.match(main, /heroInventoryIcon\(item, ''\)/);
  assert.match(main, /aria-label', `\$\{itemTitle\(item\)\}\. \$\{bonusText\(item\)\}\. \$\{statProjection\(item\)\}\./);
  assert.match(main, /const target = currentVisibleHeroInventoryItem\(item\.id\);\s*if \(!target \|\| target\.slot !== item\.slot\) return;\s*act\('EQUIP', \{ itemId: target\.id \}\);/);
  assert.match(main, /if \(!target \|\| target\.kind !== 'gear' \|\| target\.slot !== item\.slot\) return;/);
  assert.match(main, /button\(`Unequip \$\{slotName\[item\.slot\]\}`/);
  assert.match(main, /button\('Forge'/);
  assert.match(main, /className = 'hero-inventory-empty'/);
  assert.match(main, /currentHeroInventoryItem\(visibleHeroInventoryItems\(\)\);/);
  assert.match(main, /setPanel\(false, \{ keepInventoryTab: true \}\);/);
  assert.match(polish, /#scene-ui\.hero \.hero-inventory-slots \{[\s\S]*?grid-template-columns: 1fr/);
  assert.match(polish, /#scene-ui\.hero \.hero-inventory-panel \{[\s\S]*?top: 78px; right: 12px; bottom: 16px; width: min\(650px, 46vw\)/);
  assert.match(polish, /#scene-ui\.hero \.hero-inventory-panel \{[\s\S]*?grid-template-rows: auto auto minmax\(48px, 1fr\) auto/);
  assert.match(polish, /#scene-ui\.hero \.hero-compare-deck \{ display: grid;[\s\S]*?grid-template-columns: minmax\(0, 1fr\) minmax\(0, \.9fr\) minmax\(0, 1fr\)/);
  assert.match(polish, /\.hero-inventory-slots button\[data-hero-slot\]::after \{ content: attr\(data-slot-name\)/);
  assert.match(polish, /#scene-ui\.hero\[data-hero-mode="inventory"\] \.hero-inventory-slots/);
  assert.match(polish, /#scene-ui\.hero \.hero-inventory-back \{ top: 58px; left: 14px; \}/);
  assert.match(polish, /#scene-ui\.hero \.hero-inventory-back \{ top: 58px; left: 72px; \}/);
  assert.match(polish, /@media \(max-width: 959px\), \(max-height: 500px\) \{[\s\S]*?#scene-ui\.hero \.hero-inventory-panel \{ top: 59px; right: 5px; bottom: 5px/);
});

test('Workstream 1.4.2: Army showcase normalizes visible troop heights so Heavy >= Melee >= Ranged in every age', () => {
  assert.ok(ROLE_SHOWCASE_HEIGHT_TARGETS.heavy > ROLE_SHOWCASE_HEIGHT_TARGETS.melee);
  assert.ok(ROLE_SHOWCASE_HEIGHT_TARGETS.melee > ROLE_SHOWCASE_HEIGHT_TARGETS.ranged);
  for (let age = 0; age < 8; age += 1) {
    const heavy = showcaseSpriteMetrics('heavy', null, `${age}-heavy`, 210);
    const melee = showcaseSpriteMetrics('melee', null, `${age}-melee`, 210);
    const ranged = showcaseSpriteMetrics('ranged', null, `${age}-ranged`, 210);
    assert.ok(TROOP_VISIBLE_BOUNDS[`${age}-heavy`], `missing bounds for ${age}-heavy`);
    assert.ok(heavy.visibleHeight >= melee.visibleHeight - 0.5, `age ${age} heavy (${heavy.visibleHeight}) >= melee (${melee.visibleHeight})`);
    assert.ok(melee.visibleHeight >= ranged.visibleHeight - 0.5, `age ${age} melee (${melee.visibleHeight}) >= ranged (${ranged.visibleHeight})`);
    assert.ok(heavy.boxHeight <= 210 && melee.boxHeight <= 210 && ranged.boxHeight <= 210, `age ${age} box heights stay <= 210px`);
  }
  assert.match(main, /showcaseSpriteMetrics\(role, plate, `\$\{reviewAge\}-\$\{role\}`\)/);
});

test('Workstream 1.3 & 1.4: clean button gradient, no Hero Room wireframe, chrome consistency, and native <dialog> confirm', () => {
  assert.doesNotMatch(polish, /15-supporting-ui-materials\.png/, 'ghost coin-circle sheet removed from buttons and sigils');
  assert.doesNotMatch(heroRoom, /hero-masonry|hero-floor|04-supporting-chapter-4\.png|for \(let i = -3; i <= 3/);
  assert.doesNotMatch(polish, /#app\[data-class-choice="1"\] #resources/);
  assert.match(polish, /#app\[data-view="hero"\] #resources \{ gap: 6px; min-height: 34px;/);
  assert.match(main, /\$\('app'\)\.dataset\.classChoice = view === 'hero' && classChoiceOpen\(\) \? '1' : '0';/);
  assert.match(polish, /#app:not\(\[data-view="home"\]\):not\(\[data-view="campaignMapSelect"\]\):not\(\[data-combat="1"\]\):not\(\[data-class-choice="1"\]\):not\(\[data-bridge-focus="central-stone-bridge"\]\) #nav \{/);
  assert.match(game, /#app > header h1 \{\s*padding: 5px 12px;\s*border-radius: 999px;/);
  assert.match(game, /#status \{[^}]*border-radius: 999px;[^}]*background: rgba\(11, 15, 19, 0\.76\)/);
  assert.match(polish, /#scene-ui\.support:has\(\[data-war-mode\]\) \{ padding: 78px 24px 86px 84px; \}/);
  assert.doesNotMatch(main, /if \(view === 'war' && viewChanged\) setPanel\(true\)/);
  assert.match(main, /if \(view === 'tactical' && state\?\.battle\?\.status === 'PENDING' && state\?\.battle\?\.deployment && !menuSheet && !resourceSheet\) setPanel\(false\);/);
  assert.match(indexHtml, /<dialog id="confirm-dialog" aria-labelledby="confirm-title">/);
  assert.match(indexHtml, /<button type="submit" id="confirm-cancel" value="cancel" autofocus>Cancel<\/button>/);
  assert.match(game, /dialog:modal \{\s*overscroll-behavior: contain;\s*\}/);
  assert.match(game, /dialog::backdrop \{\s*overflow: hidden;\s*overscroll-behavior: contain;/);
  assert.match(main, /function confirmInGame\(/);
  assert.match(main, /dialog\.returnValue = '';/);
  assert.match(main, /dialog\.showModal\(\);/);
  assert.doesNotMatch(main, /window\.confirm\(|(?<!globalThis\.)\bconfirm\(/);
});

test('Workstream 3: Defense Retreat, Auto-Pause, Age-Matched Hero, and Defense UX/Visuals', () => {
  // 1. Retreat from Siege & Endless in both Defense actions and Pause/Menu sheet
  assert.match(defense, /const retreatLabel = session\.practice === 'endless' \? 'Retreat from Endless' : 'Retreat from Siege';/);
  assert.match(defense, /button\(retreatLabel, \(\) => requestDefenseRetreat\(\), false, 'defense-retreat', true\)/);
  assert.match(main, /'defense-retreat-menu'/);
  assert.match(main, /act\('RETREAT_DEFENSE', \{ confirm: true \}\)/);

  // 2. Auto-pause behind all overlays without replaceChildren on #world
  const lifecycle = main.slice(main.indexOf('function installLifecycle('), main.indexOf("$('save').onclick"));
  assert.match(lifecycle, /!defenseOverlayPaused\(\)/);
  const stepDefense = main.slice(main.indexOf('function stepDefenseInPlace('), main.indexOf('function paintLiveWorld('));
  assert.match(stepDefense, /if \(session\.paused \|\| defenseOverlayPaused\(\)\) return;/);
  assert.doesNotMatch(stepDefense, /replaceChildren/);
  const paintDefense = main.slice(main.indexOf('function paintDefenseEntities('), main.indexOf('function war('));
  assert.doesNotMatch(paintDefense, /replaceChildren/);

  // 3. Age-matched & proportionally scaled (~50px) Defense Hero
  assert.match(paintDefense, /const body = heroBody\(state\.hero\.class, state\.age\);/);
  assert.match(paintDefense, /const HERO_DEFENSE_HEIGHT = 50;/);
  assert.doesNotMatch(paintDefense, /scale:\s*0\.12/);

  // 4. Un-truncated Deploy Hero, live resources, wave bar, overhead HP bars, Blast indicator, stone pads, gatehouse
  assert.match(main, /'deploy-hero': 'Deploy Hero'/);
  assert.match(polish, /#app\[data-view="defense"\] #dock button\.dock-compact-action \.dock-action-caption \{[\s\S]*?font-size: 12px;[\s\S]*?overflow: visible;/);
  assert.match(polish, /#app\[data-view="defense"\]\[data-combat="1"\] > header #resources \{ display: flex; \}/);
  assert.match(main, /dataset\.defenseWaveBar = '1'/);
  assert.match(main, /dataset\.defenseBlastIndicator = '1'/);
  assert.match(paintDefense, /drawOverheadHpBar/);
  assert.match(paintDefense, /data-projectile-impact/);
  assert.match(defense, /'data-pad-style': 'stone-foundation'/);
  assert.match(defense, /'data-defense-gatehouse': '1'/);
  assert.doesNotMatch(defense, /stroke: '#e6d3a1',\s*'data-defense-pad'/);
});
