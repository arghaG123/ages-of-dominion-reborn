# Ages of Dominion Reborn — Panoramic HD 3D Kingdom Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Do NOT skip steps, do NOT invent new coordinates or styles, and do NOT modify core game rules or non-Kingdom screens.

**Date:** 2026-12-30  
**Goal:** Replace the legacy Kingdom terrain/flat-plot presentation in `c:\dev\ages-of-dominion-reborn` with the owner-approved **Panoramic HD 3D Living Kingdom** across **all 8 Campaign Ages (`0..7`) + automatic Day-1 Early Frontier progression**, including all **47 Blender 3D WebP animated sprite-sheets**, **4 halo-free kinetic clean plates**, **live AoE4 multi-worker scaffolding & cranes**, **automatic 7-state Weather wired to `state.weather`**, **automatic Day → Golden Sunset → Lantern Dusk → Starlit Night cycle**, **continuous living procedural WebAudio soundscape**, **inertial pan/zoom camera**, **Cinema / Photo Mode**, **Era-adaptive HUD chrome**, and **Hero Hall V5 portrait sync**.  
**Architecture:** Render the living 60fps panoramic valley on a dedicated `<canvas id="kingdom-canvas" width="1344" height="756">` mounted inside `#frame`, decomposed into 4 small focused ES modules (`kingdom-panoramic-sim.js`, `kingdom-panoramic-renderer.js`, `kingdom-panoramic-camera.js`, `kingdom-ambient-audio.js`) plus `kingdom-view.js` and `src/data/kingdom-panoramic-20261230.json`. Keep `<svg id="world">` synchronized above the canvas as a transparent semantic hit-target & keyboard accessibility layer (`[data-plot]`, `[data-choice="site:..."]`, `[data-walls]`) while leaving `src/core/campaign.js`, `src/core/rules.js`, `src/core/save.js`, `src/core/battle.js`, `src/data/implementation-contract.json`, `src/data/stone-scene.json`, Home (`#gate`), Hero Hall V5, Adventure, Tactical, and Defense untouched.  
**Tech Stack:** Vanilla ES Modules (`src/client/*.js`), HTML5 2D Canvas (DPR-capped `<= 2`, zero hot-loop allocations), WebAudio API procedural synthesis, JSON asset catalog (`src/data/kingdom-panoramic-20261230.json`), CSS (`src/client/game.css`, `src/client/polish.css`), Python 3.13 + Pillow asset extractor, Node test runner (`npm test`), `scripts/asset-dependencies.mjs`, `npm run build`, and Playwright/Chromium visual QA.  
**Spec / Authoritative Single Source of Truth:** All locked reference files live under `docs/plan/references/kingdom-panoramic-20261230/`:
- **Owner-Approved Playable Final Prototype (exact visuals, coordinates, animations, weather, lighting, audio & UI):** `docs/plan/references/kingdom-panoramic-20261230/panoramic-hd-kingdom-prototype.html`
- **Deterministic Asset & Catalog Extractor (extracts all 61 WebP files + `src/data/kingdom-panoramic-20261230.json`):** `docs/plan/references/kingdom-panoramic-20261230/scripts/extract_kingdom_panoramic_assets.py`

---

## Global Constraints

1. **Zero Core/Save/Contract Edits:** NEVER modify `src/core/campaign.js`, `src/core/rules.js`, `src/core/save.js`, `src/core/battle.js`, `src/core/mechanics.js`, `src/data/implementation-contract.json`, `src/data/stone-scene.json`, or `src/data/reference-data.json`. All 18 campaign plots (`townhall`, `P01..P17`), `state.walls`, `state.buildJobs`, `state.age` (`0..7`), `state.day`, `state.weather` (7 values), `state.resources`, `state.hero`, and `state.settings` keep their exact existing schemas.
2. **Zero Manual Image Generation or Blender Runs:** All **61 production WebP assets** (`9` panoramas + `47` Blender 3D sprite-sheets + `4` clean plates + `1` timber scaffold = `4.00 MB`) are ALREADY embedded in `docs/plan/references/kingdom-panoramic-20261230/panoramic-hd-kingdom-prototype.html`. Extract them ONLY via `extract_kingdom_panoramic_assets.py` into `assets/derivatives/kingdom-panoramic-20261230/`. NEVER delete legacy files in `assets/derivatives/kingdom-families-20261018/` or `assets/derivatives/kingdom-stone-populated-20261021/`.
3. **Zero Prototype Debug/Cheat Controls in Shipped Gameplay:** Do NOT put prototype showcase buttons (`1–8` Age switcher, manual Weather switcher, manual Day-1 toggle, or Auto-Tour button) on the live Kingdom HUD. Every visual state MUST be driven truthfully by live game state:
   - **Age (`0..7`):** driven strictly by `state.age`.
   - **Day-1 Early Frontier ↔ Settlement:** driven automatically by `isDay1FrontierState(state)` (`state.age === 0 && builtNonHallPlots === 0 && state.walls.level === 0`).
   - **Weather (all 7 states):** driven automatically by `state.weather` (`clear`, `rain`, `storm`, `blizz`, `fog`, `sand`, `heat`).
   - **Day / Golden Sunset / Lantern Dusk / Starlit Night:** driven automatically by `computeAutomaticLighting()` (hybrid gameplay-driven turn progression + gentle 10-minute ambient drift + End-Day overnight sweep), with a client-only **Kingdom Lighting: Auto / Always Day** toggle in Settings stored in `localStorage` (`'aod.kingdom.lighting'`, NOT in `state.settings`).
   - **Buildings, Upgrades, Walls & Barracks Drills:** driven truthfully by `state.plots`, `state.walls.level`, and `state.buildJobs`.
4. **Hero Hall V5 Portrait Sync (All 8 Classes × 4 Eras):** The Kingdom Hero Card (`#kingdom-hero-card`) MUST obtain the hero portrait from `portraitCard(state.hero.class, state.age)` in `src/client/portraits.js` (zero duplicate portrait assets, zero hardcoded 3-hero maps). Clicking it navigates to `view = 'hero'`.
5. **Zero External Network URLs & 100% Static Asset Closure:** `node scripts/asset-dependencies.mjs` MUST report `missing: []` and `unresolvedTemplates: []`, and `npm run build` MUST report `networkDependency: false`. Every asset URL at runtime MUST go through `resolveAssetUrl(file)`.
6. **Zero Per-Frame Heap Allocations & Strict Lifecycle Suspension:** Pre-allocate all ambient/particle pools (`PARTICLES[160]`, `RAIN_DROPS[245]`, `RIVER_RIPPLES[58]`, `SNOW_FLAKES[195]`, `DUSK_STARS[40]`, `BIRD_FLOCK[7]`, `riverGlints[64]`, `barges[2]`, `wagons[5]`, `citizens[20]`, `patrols[6]`, `sunMotes[28]`, `ridgeMist[9]`, `eagles[4]`, `cloudShadows[2]`) once at module init. Immediately stop canvas stepping and mute/suspend Kingdom ambient audio whenever `view !== 'kingdom'`, `document.hidden`, `suspended === true`, or a blocking dialog is active.
7. **Reduced Motion Compliance:** Honor BOTH `window.matchMedia('(prefers-reduced-motion: reduce)').matches` AND `Boolean(state?.settings?.reducedMotion)`. Under reduced motion: freeze ambient particle drift, disable storm flashes, disable Ken Burns/smooth camera glide (snap immediately), disable CSS shimmer/float animations, and keep a sharp static rendered valley frame.
8. **Preserve Existing Test & Screen Contracts:**
   - Do NOT alter Home (`#gate`), Hero Hall V5 (`hero-room.js`, `hero-halls-20261228.json`, 85 files under `hero-hall-v5-20261228/`), Adventure (`adventure-fx.js`, `adventure-presentation.js`), Tactical, Defense, Forge, Market, or Story screens.
   - Preserve existing CSS selectors & tokens in `src/client/polish.css` asserted by `tests/visual-responsive-20261018.test.mjs` (L380–385), `tests/round3-repairs-20261221.test.mjs` (L165), and `tests/workstream5-polish-20261213.test.mjs` (L41–51).
   - Preserve `stepKingdomWorkersInPlace` and no-`replaceChildren` inside `paintLiveWorld()`/`onFrame` (asserted by `tests/adventure-living-map-polish.test.mjs` L1211–1226).
9. **Responsive Desktop & Mobile Landscape (`1280×720`, `1376×768`, `933×424`, `825×375`):** Zero horizontal overflow, zero topbar clipping, all interactive buttons `>= 44px` (`>= 48px` on `@media (max-height: 500px)`), full `env(safe-area-inset-*)` support, and unobstructed valley sightlines.
10. **Windows PowerShell 5.1 Compatibility:** When running verification commands on Windows PowerShell 5.1, do NOT chain commands with `&&` or `||`; run one command per line or use `; if ($LASTEXITCODE -eq 0) { ... }`.

---

## Review Focus

The five highest-risk failure modes for a low-reasoning executor implementing this plan, each pinned to a specific task and automated test:

1. **Corrupted or Truncated Calibrated Coordinates (`RIVER_UPPER`, `ROAD_SPLINES`, `RAIL_SPLINE`, `OCCLUDER_POLYS`, `CITY_WINDOWS`, `WALL_TORCHES`, `DISTRICT_FLOURISHES`):** If any array is summarized or shortened, trains leave tracks, vehicles clip over bridges, or night windows float in the sky. **Pinned in Task 2** (`tests/kingdom-panoramic-20261230.test.mjs`) asserting exact element counts (`RIVER_UPPER=13`, `RIVER_LOWER=9`, `ROAD_SPLINES=4`, `PATROL_SPLINES=2`, `OCCLUDER_POLYS=7`, `CHIMNEYS=6`, `CITY_WINDOWS=69`, `WALL_TORCHES=14`, `FUTURE_BIODOMES=9`, `DISTRICT_FLOURISHES=9`) and valid `[0..1344]×[0..756]` coordinate bounds.
2. **Double-Transform or Hit-Target Drift Between `#frame`, `<canvas id="kingdom-canvas">`, and `<svg id="world">` (`main.js` `fitScene()` L2380–L2396 & legacy `$('world')` click listener L12651–L12666):** If `#frame` keeps its legacy `translate(...) scale(...)` transform while `kingdomCamera` ALSO transforms `#kingdom-canvas` and `#world`, the scene double-scales; and if `main.js` L12651–L12666 still runs `inverse(contract.geometry.kingdom.worldToSource, ...)` on `#world` clicks, clicking panoramic plots immediately closes the inspector. **Pinned in Task 5 & Task 7** (neutralizing `#frame` on Kingdom, routing `main.js` L12651–L12666 through `kingdomCamera`/`hitTestLandmark`, camera math round-trip test, + Task 9 Playwright clicks at `1280×720` and `825×375`).
3. **Breaking Existing Kingdom CSS/DOM Assertions in `polish.css` or `main.js`:** Editing `#app[data-view="kingdom"]` rules carelessly will fail `visual-responsive-20261018.test.mjs` (L380–385), `round3-repairs-20261221.test.mjs` (L165), `workstream5-polish-20261213.test.mjs` (L41–51), or `adventure-living-map-polish.test.mjs` (L1220). **Pinned in Task 7 & Task 8** by appending new Kingdom panoramic CSS rules cleanly rather than deleting asserted selectors, and running the full `npm test` suite.
4. **Adding Lighting Preference to `state.settings` Breaking Save Validation (`src/core/campaign.js` L733 / `src/core/save.js`):** `validate()` enforces exact `state.settings` fields. **Pinned in Task 2 & Task 7** by storing `lightingPref` exclusively in `localStorage.getItem('aod.kingdom.lighting')` with safe `try/catch` fallback, tested alongside `newCampaign` + `save`/`load` round-trip in Task 8.
5. **Kingdom Audio Leak or Canvas RAF Leak When Switching to Hero Hall / Adventure / Home / Hidden Tab:** If `kingdom-ambient-audio.js` keeps noise nodes audible or `kingdom-panoramic-renderer.js` runs its own unmanaged `requestAnimationFrame` loop, switching screens wastes battery/CPU and breaks `audio-background.test.mjs`. **Pinned in Task 6 & Task 7** by driving rendering strictly from `main.js`'s existing `frameClock` (`paintLiveWorld`), gating ambient audio on `view === 'kingdom' && !suspended && !muted`, and testing suspend/view-switch cleanup in Task 6 & Task 9.

---

## Asset & File Map

| Area | Files Created / Modified | Responsibility |
|---|---|---|
| **Production Assets (`61` WebP, `4.00 MB`)** | Create `assets/derivatives/kingdom-panoramic-20261230/{panoramas,sprites3d,clean-plates,scaffold}/*.webp` (61 files); Create `src/data/kingdom-panoramic-20261230.json` | 9 locked-valley `1344×756` panoramas (`stone..future` + `day1-frontier`), 47 Blender 3D sprite-sheets, 4 halo-free landmark clean plates, 1 timber scaffold, and 19 verified plot/wall anchors (`townhall`, `P01..P17`, `walls`). Generated 100% deterministically by `extract_kingdom_panoramic_assets.py`. |
| **Kingdom Painting & Anchor Contract** | Modify `src/client/kingdom-view.js` | Routes `kingdomPainting(state)` to `kingdom-panoramic-20261230`, adds `isDay1FrontierState(state)`, `kingdomEraTheme(age)`, `panoramicPlotAnchor(plotId)`; preserves all existing exported functions. |
| **Pure Sim, Geometry, Auto Lighting & 7-State Weather** | Create `src/client/kingdom-panoramic-sim.js` | Verbatim calibrated prototype splines/landmarks/windows/torches/flourishes, spline math, `computeAutomaticLighting()`, `weatherVisualProfile()` (all 7 `state.weather` modes), `calcKingdomPower()`. 100% Node-testable (zero DOM). |
| **5-Layer Panoramic Canvas Renderer** | Create `src/client/kingdom-panoramic-renderer.js` | Preloads 61 WebP assets via `resolveAssetUrl`, builds bridge front-truss masks & volumetric puff textures once, draws all 5 layers (panoramas, landmarks, river/boats/ripples, pitch-corrected traffic & curving articulated trains, Barracks 3D drills, Day-1 camp, real `buildJobs` AoE4 scaffolding/cranes/builders, Lv3–5 flourishes, 4-mode lighting + stars, 7-state weather, diegetic UI & flying orbs). |
| **Camera, Cinema Mode & Hotkeys** | Create `src/client/kingdom-panoramic-camera.js` | Inertial pan/zoom (`1.0×–2.25×`), wheel/drag/pinch, `focusWorldPoint()`, `resetCamera()`, synchronized canvas+SVG transform, Cinema / Photo Mode (`inert`, auto-dim pill, PNG download), Kingdom desktop hotkeys (`C, D, H, M, Space/0, Esc`). |
| **Living Procedural Soundscape** | Modify `src/client/audio.js`; Create `src/client/kingdom-ambient-audio.js` | Exports `getAudioNodes()` from `audio.js`; synthesizes river murmur, weather breeze, rain/storm patter, dusk/night crickets, live AoE4 hammer/saw foley synced to `state.buildJobs`, plus harvest/Age-Up/train SFX. |
| **Main App, Markup & CSS Wiring** | Modify `index.html`, `src/client/main.js`, `src/client/game.css`, `src/client/polish.css` | Mounts `#kingdom-canvas`, `#kingdom-hero-card` (using Hero Hall V5 `portraitCard`), `#kingdom-age-banner`, `#kingdom-cinema-bar`, `#kingdom-orb-layer`, Settings `Kingdom Lighting` toggle, and `#app[data-view="kingdom"]` Era-adaptive + Cinema + Mobile CSS. |
| **Tests & Visual QA** | Create `tests/kingdom-panoramic-20261230.test.mjs`; Modify `tests/asset-dependencies.test.mjs` (L41–42), `tests/four-repairs-20261017.test.mjs` (L48, L130–246, L442) | Pins 61-asset closure, exact coordinate counts, 7 weather profiles, 4 auto lighting modes, camera math, audio suspend, full `npm test` green, `npm run build` clean, and multi-viewport Playwright screenshots. |

---

## Tasks

### Task 1: Extract All 61 Panoramic WebP Assets, Generate Catalog & Route `kingdom-view.js`

**Files:**
- Run: `docs/plan/references/kingdom-panoramic-20261230/scripts/extract_kingdom_panoramic_assets.py`
- Create (via script): `assets/derivatives/kingdom-panoramic-20261230/` (61 `.webp` files)
- Create (via script): `src/data/kingdom-panoramic-20261230.json`
- Modify: `src/client/kingdom-view.js:1-115`
- Modify: `tests/asset-dependencies.test.mjs:40-44`
- Modify: `tests/four-repairs-20261017.test.mjs:40-247,431-445`
- Create: `tests/kingdom-panoramic-20261230.test.mjs`

**Interfaces:**
- Consumes: `docs/plan/references/kingdom-panoramic-20261230/panoramic-hd-kingdom-prototype.html`
- Produces:
  - `src/data/kingdom-panoramic-20261230.json` (`version`, `stage: [1344, 756]`, `assetCount: 61`, `panoramas` [9], `sprites3d` [47], `cleanPlates` [4], `scaffold` [1], `plotAnchors` [19])
  - Exports in `src/client/kingdom-view.js`:
    - `KINGDOM_AGES` (unchanged 8-age array)
    - `WALL_KIND` (unchanged 8-age map)
    - `wallPhase(state) -> 'none' | 'scaffold' | 'built' | 'tall'` (unchanged logic)
    - `isDay1FrontierState(state) -> boolean` (`true` iff `(state?.age ?? 0) === 0`, `(state?.walls?.level || 0) === 0`, and zero non-`townhall` plots have `level >= 1`)
    - `kingdomEraTheme(age) -> 'ancient' | 'medieval' | 'industrial' | 'modern' | 'future'` (exact 5 prototype chrome themes from `HTML L468–L484`: `0..2 -> 'ancient'`, `3..4 -> 'medieval'`, `5 -> 'industrial'`, `6 -> 'modern'`, `7 -> 'future'`)
    - `panoramicPlotAnchor(plotId) -> { x, y, rx, ry, scafW, scafH, zone, region } | null`
    - `kingdomPainting(state) -> { age, phase, file, wallKind, stamps: [], day1Frontier: boolean, panoramic: true }`
    - `wallHostAttrs`, `tutorialBuildSiteId`, `plotPresentation`, `kingdomWallTrace`, `kingdomAffordabilitySummary`, `secondsUntilAffordable`, `formatWaitDuration` (ALL preserved with identical signatures)

- [ ] **Step 1: Write failing catalog & `kingdom-view.js` tests in `tests/kingdom-panoramic-20261230.test.mjs`**

Create `tests/kingdom-panoramic-20261230.test.mjs` with tests:
1. `'kingdom panoramic catalog registers all 61 WebP assets with verified SHA-256 and 1344x756 panoramas'` — imports `../src/data/kingdom-panoramic-20261230.json` with `{ type: 'json' }`, asserts `catalog.assetCount === 61`, `Object.keys(catalog.panoramas).length === 9`, `Object.keys(catalog.sprites3d).length === 47`, `Object.keys(catalog.cleanPlates).length === 4`, `Object.keys(catalog.plotAnchors).length === 19`, every file exists on disk, and its SHA-256 matches `entry.sha256`.
2. `'kingdomPainting routes fresh Age 0 campaign to day1-frontier and built/later ages to locked panoramas'` — asserts:
   - `fresh()` (`age: 0`, 0 non-hall built plots, `walls.level: 0`) → `isDay1FrontierState(state) === true` and `kingdomPainting(state).file === 'assets/derivatives/kingdom-panoramic-20261230/panoramas/day1-frontier.webp'`
   - Once any non-hall plot reaches `level: 1` OR `walls.level >= 1` → `isDay1FrontierState(state) === false` and `kingdomPainting(state).file === 'assets/derivatives/kingdom-panoramic-20261230/panoramas/stone.webp'`
   - Ages `1..7` → `assets/derivatives/kingdom-panoramic-20261230/panoramas/${age}.webp`
   - `kingdomEraTheme(0..7)` returns `['ancient','ancient','ancient','medieval','medieval','industrial','modern','future']`
   - `panoramicPlotAnchor('townhall')` returns `{ x: 584, y: 298, ... }` and all 18 `contract.geometry.kingdom.sites` IDs + `'walls'` return non-null anchors with pairwise distance `>= 75px` (`min === 76.2px` between `P05` and `P09`).

- [ ] **Step 2: Run the new test to verify it fails**

Run: `node --test tests/kingdom-panoramic-20261230.test.mjs`  
Expected: FAIL (`Cannot find module '../src/data/kingdom-panoramic-20261230.json'`).

- [ ] **Step 3: Run the deterministic Python extractor script**

Run:
```powershell
python docs/plan/references/kingdom-panoramic-20261230/scripts/extract_kingdom_panoramic_assets.py
```
Expected stdout JSON: `"assetCount": 61, "panoramas": 9, "sprites3d": 47, "cleanPlates": 4, "scaffold": 1, "totalMB": 4.0`.

- [ ] **Step 4: Update `src/client/kingdom-view.js`**

Import `panoramicCatalog from '../data/kingdom-panoramic-20261230.json' with { type: 'json' };`.
1. Remove the old `STONE_FAMILY` and `AGE_FAMILY` string constants (do NOT delete files on disk — just stop referencing them in `kingdom-view.js`).
2. Add `isDay1FrontierState(state)`:
   ```js
   export function isDay1FrontierState(state) {
     if ((state?.age ?? 0) !== 0) return false;
     if ((state?.walls?.level || 0) > 0) return false;
     const plots = Array.isArray(state?.plots) ? state.plots : [];
     return !plots.some(plot => plot && plot.id !== 'townhall' && (plot.level || 0) > 0);
   }
   ```
3. Add `kingdomEraTheme(age)`:
   ```js
   export function kingdomEraTheme(age) {
     const idx = Number.isInteger(age) ? Math.max(0, Math.min(7, age)) : 0;
     if (idx <= 2) return 'ancient';
     if (idx <= 4) return 'medieval';
     if (idx === 5) return 'industrial';
     if (idx === 6) return 'modern';
     return 'future';
   }
   ```
4. Add `panoramicPlotAnchor(plotId)`: returns `panoramicCatalog.plotAnchors[plotId] || null`.
5. Update `kingdomPainting(state)`:
   ```js
   export function kingdomPainting(state) {
     const age = KINGDOM_AGES[state?.age] || 'stone';
     const phase = wallPhase(state);
     const wallKind = phase === 'built' || phase === 'tall' ? WALL_KIND[age] : phase;
     const day1Frontier = isDay1FrontierState(state);
     const key = day1Frontier ? 'day1_frontier' : age;
     const file = panoramicCatalog.panoramas[key]?.file || panoramicCatalog.panoramas.stone.file;
     return { age, phase, file, wallKind, stamps: [], day1Frontier, panoramic: true };
   }
   ```
6. Keep `wallHostAttrs`, `tutorialBuildSiteId`, `plotPresentation`, `kingdomWallTrace`, `kingdomAffordabilitySummary`, `secondsUntilAffordable`, and `formatWaitDuration` completely intact.

- [ ] **Step 5: Update legacy painting-path assertions in `tests/asset-dependencies.test.mjs` and `tests/four-repairs-20261017.test.mjs`**

1. In `tests/asset-dependencies.test.mjs` lines 41–42, replace the two old `kingdom-families-20261018` / `kingdom-stone-populated-20261021` count checks with:
   ```js
   assert.equal(closure.files.filter(file => file.startsWith('assets/derivatives/kingdom-panoramic-20261230/')).length, 61);
   assert.equal(closure.files.filter(file => file.startsWith('assets/derivatives/kingdom-panoramic-20261230/panoramas/')).length, 9);
   assert.equal(closure.files.filter(file => file.startsWith('assets/derivatives/kingdom-panoramic-20261230/sprites3d/')).length, 47);
   ```
2. In `tests/four-repairs-20261017.test.mjs`:
   - Line 48: assert `painting.file === 'assets/derivatives/kingdom-panoramic-20261230/panoramas/day1-frontier.webp'` and `painting.day1Frontier === true`.
   - Lines 130–198 (`'all ages route all four wall phases...'`): verify all 9 panoramic WebP files under `assets/derivatives/kingdom-panoramic-20261230/panoramas/` exist on disk and have exact `1344×756` (`16:9`) dimensions; verify `wallPhase(state)` transitions `'none' -> 'scaffold' -> 'built' -> 'tall'` and `kingdomPainting(state).wallKind === WALL_KIND[ageName]`, `stamps.length === 0`, and `painting.file === assets/derivatives/kingdom-panoramic-20261230/panoramas/${ageName}.webp` once `walls.level >= 1` (or `day1-frontier.webp` for fresh unbuilt Stone Age). Keep the `kingdomWallTrace` and `plotPresentation` assertions at lines 198–212 unchanged.
   - Lines 226, 230, 236, 239, 245: assert `assets/derivatives/kingdom-panoramic-20261230/panoramas/medieval.webp` while keeping every `phase` (`none`, `scaffold`, `built`, `tall`), `wallKind` (`stone-curtain`), and `stamps.length === 0` assertion intact.
   - Line 442: assert `assets/derivatives/kingdom-panoramic-20261230/panoramas/future.webp`.
   - **Leave untouched:** Lines `66–128` (`empty-site footprints`) and `248–310` (`medieval through future walls`) read legacy `assets/derivatives/mock-led-20261016/kingdom/` files directly on disk — since legacy assets are never deleted, those tests stay green without modification!

- [ ] **Step 6: Run tests and asset-dependency closure check**

Run:
```powershell
node --test tests/kingdom-panoramic-20261230.test.mjs tests/asset-dependencies.test.mjs tests/four-repairs-20261017.test.mjs
node scripts/asset-dependencies.mjs
```
Expected: All 3 test files PASS; `asset-dependencies.mjs` outputs `"missing": []`, `"unresolvedTemplates": []`, and includes all 61 files under `assets/derivatives/kingdom-panoramic-20261230/`.

---

### Task 2: Create Pure Panoramic Simulation, Geometry, Automatic Lighting & 7-State Weather Module (`src/client/kingdom-panoramic-sim.js`)

**Files:**
- Create: `src/client/kingdom-panoramic-sim.js`
- Modify: `tests/kingdom-panoramic-20261230.test.mjs`

**Interfaces:**
- Consumes: `docs/plan/references/kingdom-panoramic-20261230/panoramic-hd-kingdom-prototype.html` (exact calibrated coordinate arrays), `src/data/kingdom-panoramic-20261230.json`
- Produces exports in `src/client/kingdom-panoramic-sim.js`:
  - Constants: `WORLD_W = 1344`, `WORLD_H = 756`, `SIN_CAM_PITCH`, `TRAIN_PX_PER_UNIT = 15.2`, `AGE_META`, `AGE_3D_MAP`, `RIVER_UPPER` (13 pts), `RIVER_LOWER` (9 pts), `RIVER_SPLINE`, `ROAD_SPLINES` (4 splines), `RAIL_SPLINE`, `LEVEL_CROSSING`, `PATROL_SPLINES` (2 splines), `OCCLUDER_POLYS` (7 polys), `CHIMNEYS` (6 stacks), `BARGES_TEMPLATE` (2), `WAGONS_TEMPLATE` (5), `PATROLS_TEMPLATE` (6), `EAGLES_TEMPLATE` (4), `CLOUD_SHADOWS_TEMPLATE` (2), `FLAG_STYLE_BY_AGE`, `AGE_FLAGS`, `FARM_HARVESTERS`, `QUARRY_WORKERS`, `FARM_TRACTOR_TEMPLATE`, `SHEEP_PASTURES`, `CITY_WINDOWS` (69 pts), `WALL_TORCHES` (14 pts), `FUTURE_BIODOMES` (9 pts), `DISTRICT_FLOURISHES` (9 districts), `SOLDIER_BY_AGE`, `PIONEER_TRAIL`, `PIONEERS_TEMPLATE`
  - Pure Functions:
    - `projLenFactor(screenAngRad: number) -> number`
    - `buildSpline(pts: Array<[number, number]>, stepsPerSeg?: number) -> { raw, dists, total }`
    - `sampleSplineAtDist(sp, distPx: number) -> { x, y, ang }`
    - `sampleSpline(sp, u: number) -> { x, y, ang }`
    - `perspScale(y: number) -> number`
    - `weatherVisualProfile(weatherKey: string) -> { key, rain, storm, snow, fog, sand, heat, windMult, overcastAlpha }`
    - `computeAutomaticLighting({ state, idleSeconds, lightingPref, dayCycleProgress, maxDailyMoves }) -> { mode: 'morning'|'golden'|'dusk'|'night', target: { golden, dusk, night } }`
    - `readLightingPref(storage?) -> 'auto' | 'day'` and `writeLightingPref(pref, storage?) -> 'auto' | 'day'` (uses key `'aod.kingdom.lighting'` inside `try/catch`)
    - `calcKingdomPower(state) -> number`
    - `eraBuildingDisplayName(ageKey: string, buildingType: string, fallbackName: string) -> string`

- [ ] **Step 1: Add failing unit tests to `tests/kingdom-panoramic-20261230.test.mjs`**

Add tests asserting:
1. **Exact Calibrated Geometry Pins:** `RIVER_UPPER.length === 13`, `RIVER_LOWER.length === 9`, `ROAD_SPLINES.length === 4`, `PATROL_SPLINES.length === 2`, `OCCLUDER_POLYS.length === 7`, `CHIMNEYS.length === 6`, `CITY_WINDOWS.length === 69`, `WALL_TORCHES.length === 14`, `FUTURE_BIODOMES.length === 9`, `Object.keys(DISTRICT_FLOURISHES).length === 9`, `Object.keys(AGE_3D_MAP).length === 8`, `Object.keys(SOLDIER_BY_AGE).length === 8`. Also assert `sampleSpline(RAIL_SPLINE, 0.5)` returns finite `{ x, y, ang }` within `[0..1344]×[0..756]`, and `projLenFactor(0) === 1` while `projLenFactor(Math.PI / 2)` is within `0.001` of `Math.sin(32 * Math.PI / 180)`.
2. **All 7 Core Weather Mappings (`weatherVisualProfile`):**
   - `'clear'` → all intensities `0`
   - `'rain'` → `rain === 1`, `storm === 0`, `snow === 0`
   - `'storm'` → `rain === 1`, `storm === 1`, `windMult >= 1.35`
   - `'blizz'` → `snow === 1`, `rain === 0`
   - `'fog'` → `fog === 1`, `rain === 0`
   - `'sand'` → `sand === 1`, `windMult >= 1.25`
   - `'heat'` → `heat === 1`
   - unknown / `null` → safe fallback to `'clear'` profile
3. **Automatic Lighting (`computeAutomaticLighting`):**
   - `lightingPref: 'day'` ALWAYS returns `mode: 'morning'` with `{ golden: 0, dusk: 0, night: 0 }` even if `state.defense` is active or `idleSeconds = 560`.
   - Active `state.defense` with `lightingPref: 'auto'` returns `mode: 'night'` (`night >= 0.75`).
   - Gameplay moves ratio (`adventure.moves / maxDailyMoves`): `1.0` → `'morning'`, `0.35` → `'golden'`, `0.05` → `'dusk'`.
   - Ambient idle cycle (`idleSeconds` on `600s` cycle with full moves): `100` → `'morning'`, `430` → `'golden'`, `510` → `'dusk'`, `575` → `'night'`.
   - `dayCycleProgress` (End-Day sweep `[0..1]`): `0.2` → golden peak, `0.48` → dusk/night peak (`night > 0.6`), `0.95` → back to morning (`golden < 0.25 && night < 0.1`).
4. **Kingdom Power (`calcKingdomPower`):** strictly increases when a plot level increases, when `walls.level` increases, or when `state.age` increases.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/kingdom-panoramic-20261230.test.mjs`  
Expected: FAIL (`Cannot find module '../src/client/kingdom-panoramic-sim.js'`).

- [ ] **Step 3: Implement `src/client/kingdom-panoramic-sim.js`**

1. Copy VERBATIM (do NOT summarize or edit any coordinates!) from `docs/plan/references/kingdom-panoramic-20261230/panoramic-hd-kingdom-prototype.html`:
   - `AGE_META` (`HTML L987–L1068`)
   - `RIVER_UPPER`, `RIVER_LOWER`, `SIN_CAM_PITCH`, `projLenFactor`, `buildSpline`, `sampleSplineAtDist`, `sampleSpline`, `RIVER_SPLINE`, `ROAD_SPLINES`, `RAIL_SPLINE`, `LEVEL_CROSSING`, `PATROL_SPLINES`, `OCCLUDER_POLYS`, `CHIMNEYS`, plus initial ambient entity templates `barges` (2), `wagons` (5), `patrols` (6), `eagles` (4), `cloudShadows` (2) (`HTML L1482–L1722`)
   - `perspScale` (`HTML L1724–L1736`)
   - `TRAIN_PX_PER_UNIT`, `AGE_3D_MAP` (`HTML L1840–L1857`)
   - `FLAG_STYLE_BY_AGE`, `AGE_FLAGS`, `FARM_HARVESTERS`, `QUARRY_WORKERS`, `FARM_TRACTOR` (`{ x0: 998, y0: 344, x1: 1104, y1: 372, t: 0.35, dir: 1, sp: 0.055 }`), `SHEEP_PASTURES`, `CITY_WINDOWS`, `WALL_TORCHES`, `FUTURE_BIODOMES`, `DISTRICT_FLOURISHES` (`HTML L2701–L2799`)
   - `SOLDIER_BY_AGE` (`HTML L3659–L3664`)
   - `PIONEER_TRAIL`, `PIONEERS_TEMPLATE` (`HTML L3707–L3712`)
2. Implement `weatherVisualProfile(weatherKey)`:
   ```js
   const WEATHER_PROFILES = Object.freeze({
     clear: Object.freeze({ key: 'clear', rain: 0, storm: 0, snow: 0, fog: 0, sand: 0, heat: 0, windMult: 1.0, overcastAlpha: 0 }),
     rain:  Object.freeze({ key: 'rain',  rain: 1, storm: 0, snow: 0, fog: 0.15, sand: 0, heat: 0, windMult: 1.2, overcastAlpha: 0.18 }),
     storm: Object.freeze({ key: 'storm', rain: 1, storm: 1, snow: 0, fog: 0.25, sand: 0, heat: 0, windMult: 1.55, overcastAlpha: 0.30 }),
     blizz: Object.freeze({ key: 'blizz', rain: 0, storm: 0, snow: 1, fog: 0.12, sand: 0, heat: 0, windMult: 1.3, overcastAlpha: 0.14 }),
     fog:   Object.freeze({ key: 'fog',   rain: 0, storm: 0, snow: 0, fog: 1, sand: 0, heat: 0, windMult: 0.75, overcastAlpha: 0.16 }),
     sand:  Object.freeze({ key: 'sand',  rain: 0, storm: 0, snow: 0, fog: 0.10, sand: 1, heat: 0.35, windMult: 1.45, overcastAlpha: 0.14 }),
     heat:  Object.freeze({ key: 'heat',  rain: 0, storm: 0, snow: 0, fog: 0, sand: 0.15, heat: 1, windMult: 0.9, overcastAlpha: 0 }),
   });
   export function weatherVisualProfile(weatherKey) {
     return WEATHER_PROFILES[weatherKey] || WEATHER_PROFILES.clear;
   }
   ```
3. Implement `computeAutomaticLighting({ state, idleSeconds = 0, lightingPref = 'auto', dayCycleProgress = null, maxDailyMoves = 10 })`:
   - If `lightingPref === 'day'`, return `{ mode: 'morning', target: { golden: 0, dusk: 0, night: 0 } }`.
   - If `Number.isFinite(dayCycleProgress)` in `[0, 1]` (End-Day sweep over `2.6s`):
     - `p < 0.28`: ramp `golden = p / 0.28`, `dusk = 0`, `night = 0` (`mode: 'golden'`)
     - `p < 0.50`: `u = (p - 0.28) / 0.22`, `golden = 1 - u * 0.8`, `dusk = u`, `night = Math.max(0, (u - 0.35) / 0.65) * 0.9` (`mode: u > 0.5 ? 'night' : 'dusk'`)
     - `p < 0.74`: `u = (p - 0.50) / 0.24`, `golden = 0.2 + u * 0.65`, `dusk = 1 - u * 0.75`, `night = (1 - u) * 0.9` (`mode: u < 0.5 ? 'night' : 'dusk'`)
     - `p >= 0.74`: `u = (p - 0.74) / 0.26`, `golden = (1 - u) * 0.85`, `dusk = (1 - u) * 0.25`, `night = 0` (`mode: u > 0.6 ? 'morning' : 'golden'`)
   - If `state?.defense`: return `{ mode: 'night', target: { golden: 0.1, dusk: 0.75, night: 0.85 } }`.
   - If `state?.adventure && Number.isFinite(state.adventure.moves) && maxDailyMoves > 0`:
     - `ratio = state.adventure.moves / maxDailyMoves`
     - If `ratio <= 0.15` → `{ mode: 'dusk', target: { golden: 0.2, dusk: 1, night: 0.35 } }`
     - If `ratio <= 0.55` → `{ mode: 'golden', target: { golden: 1, dusk: 0.12, night: 0 } }`
   - Otherwise gentle `600s` ambient cycle (`cyc = ((idleSeconds % 600) + 600) % 600`):
     - `< 390`: `morning` `{ golden: 0, dusk: 0, night: 0 }`
     - `< 480`: `golden` `{ golden: 1, dusk: 0.1, night: 0 }`
     - `< 552`: `dusk` `{ golden: 0.22, dusk: 1, night: 0.25 }`
     - `>= 552`: `night` `{ golden: 0.05, dusk: 0.75, night: 0.95 }`
4. Implement `readLightingPref`, `writeLightingPref`, `calcKingdomPower`, and `eraBuildingDisplayName`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/kingdom-panoramic-20261230.test.mjs`  
Expected: PASS.

---

### Task 3: Create 5-Layer Panoramic Canvas Renderer — Part 1 (Asset Preloader, Layer 0 Backdrops, Layer 1 Landmarks, River, Traffic, Articulated Trains, Barracks & Day-1 Camp)

**Files:**
- Create: `src/client/kingdom-panoramic-renderer.js`
- Modify: `tests/kingdom-panoramic-20261230.test.mjs`

**Interfaces:**
- Consumes: `src/data/kingdom-panoramic-20261230.json`, `src/client/kingdom-view.js`, `src/client/kingdom-panoramic-sim.js`
- Produces exports in `src/client/kingdom-panoramic-renderer.js`:
  - `createKingdomRenderer({ canvas, orbLayer, resolveAssetUrl, getCosts, getRates, getBuildingName, onAudioCue })` returning controller object:
    - `preload() -> Promise<void>` (idempotent, loads all 61 WebP files once via `resolveAssetUrl`, generates `bridgeFront` truss masks for `industrial` & `future`, generates `iron`/`cyber` tinted scaffold sprites, builds baked volumetric puff & mote textures)
    - `render({ now, dt, state, hoveredId, selectedId, tutorialSiteId, cinemaMode, reducedMotion, lightingPref, maxDailyMoves, worldToScreen, headerResRects }) -> void`
    - `triggerAgeTransition(prevAgeIdx, nextAgeIdx) -> void` (sets `ageFade = 0`, spawns golden Age-Up shockwave)
    - `triggerEndDaySweep() -> void` (starts `2.6s` smooth overnight sweep)
    - `triggerJobCompleteBurst(plotId, newLevel) -> void` (spawns celebratory dust/gold burst & completion flash)
    - `spawnCommandRipple(wx, wy, color?) -> void`
    - `spawnHarvestBurst(plotId, resKey, headerRect) -> void`
    - `hitTestLandmark(wx, wy, state) -> { kind: 'plot' | 'walls' | 'train' | 'boat' | null, id: string | null }`
    - `getVisualState() -> { ageFade, day1Fade, lightMode, weatherKey, loadedCount, totalCount }` (deterministic inspection hook for tests & Playwright QA!)
    - `destroy() -> void` (clears DOM flying orbs & releases references)

- [ ] **Step 1: Add failing renderer contract test in `tests/kingdom-panoramic-20261230.test.mjs`**

Add test asserting `createKingdomRenderer` is exported and `hitTestLandmark(584, 298, fresh())` resolves `{ kind: 'plot', id: 'townhall' }`, `hitTestLandmark(482, 586, fresh())` resolves `{ kind: 'plot', id: 'P01' }`, `hitTestLandmark(806, 642, fresh())` resolves `{ kind: 'walls', id: 'walls' }`, and `hitTestLandmark(20, 20, fresh())` returns `{ kind: null, id: null }`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/kingdom-panoramic-20261230.test.mjs`  
Expected: FAIL (`Cannot find module '../src/client/kingdom-panoramic-renderer.js'`).

- [ ] **Step 3: Implement Part 1 of `src/client/kingdom-panoramic-renderer.js`**

Port verbatim (adapting global `state` to the passed-in real `state` parameter) from `docs/plan/references/kingdom-panoramic-20261230/panoramic-hd-kingdom-prototype.html`:
1. **Asset Loading & Pre-Baked Textures:**
   - `makeTintedSprite` (`HTML L1149–L1172`), `extractBridgeFrontTruss` (`HTML L1174–L1215`), `buildVolumetricPuff` (`HTML L1259–L1302`), `buildMoteSprite` (`HTML L1304–L1316`). Build `TEX.smokeWarm`, `TEX.smokeLight` (used for `fog` weather banks), `TEX.dust`, and `TEX.mote` once at init. **Do NOT port dead legacy helpers `buildMicroHumanSheet` (`HTML L1318`) or `buildTransportSprites` (`HTML L1372`)** — they have zero call sites because all humans and vehicles use the 47 real Blender 3D WebP sprite-sheets!
   - Load every file in `panoramicCatalog.panoramas` (9), `panoramicCatalog.sprites3d` (47), `panoramicCatalog.cleanPlates` (4), and `panoramicCatalog.scaffold` (1) through `resolveAssetUrl(entry.file)`. Also lazily cache existing building art from `age-buildings.json` via `resolveAssetUrl(ageBuildings.ages[ageKey][type].file)` so AoE4 rising building reveals on open plots (`P01`, Day-1 clearings) render real age-matched architecture with zero extra assets!
2. **Layer 0 (Locked-Valley Panorama + Smooth Age & Day-1 Cross-Fades):**
   - `HTML L3980–L3996`: Draw current age panorama (`1344×756`), cross-fade from `prevAge` when `ageFade < 1`, and smoothly interpolate `day1Fade` toward `isDay1FrontierState(state) ? 1 : 0` (`dt * 1.6`, or instant under `reducedMotion`), overlaying `panoramas.day1_frontier` cleanly.
3. **Layer 1 (Living 3D World):**
   - `draw3DSprite` (`HTML L1859–L1889`) using sprite metadata from `panoramicCatalog.sprites3d[key]`.
   - `drawKineticLandmarks` (`HTML L2934–L3024`):
     - Clean-plate + spinning 3D `windmill_blades_3d` at `(1131, 279)` (`medieval`, `gunpowder`); clean-plate + spinning twin `turbine_blades_3d` at `(1213, 212)` & `(1285, 214)` (`modern`, `future`).
     - Turning 3D river mill `waterwheel_3d` at `(976, 456)` with water spray particles for Ages II–VI (`bronze`, `iron`, `medieval`, `gunpowder`, `industrial`).
     - Future Sovereign Arcology pulsing cyan/gold holo-spire at `(576, 184)` + all 9 breathing `FUTURE_BIODOMES`.
     - Waving 3D heraldic flags (`AGE_FLAGS`), moving 3D `tractor_3d` across eastern fields (`FARM_TRACTOR`), grazing 3D `sheep_3d` pastures, eastern harvesters, and quarry workers.
   - `drawRiverFX` (`HTML L1891–L1987`) + `drawRiverRainRipples` (`HTML L3539–L3574`): clipped `RIVER_UPPER` & `RIVER_LOWER` polygons so 3D boats glide UNDER the bridge arch, 64 sunlit `riverGlints`, boat wakes, tracked `lastBoatHitPos` for click micro-delights, plus 58 clipped concentric double-ring rain ripples driven by `weatherW.rain`.
   - `draw3DHuman` (`HTML L1989–L1995`), `drawForegroundOccluders` (`HTML L1997–L2028`), `drawTrainBellowsJoint` (`HTML L2030–L2048`), `drawRoadLife` (`HTML L2050–L2274`): 5 pitch-corrected (`projLenFactor`) 3D era vehicles with level-crossing train gate yields, 20 strolling citizens, 6 rampart patrols, seamless articulated curving 3D trains with bellows (`lastTrainHitPos` tracked for click Easter egg!), `OCCLUDER_POLYS` + `extractBridgeFrontTruss` bridge arches so trains/vehicles pass cleanly through bridges/gates/groves, and headlight cones when `lightW.dusk + lightW.night > 0.2`.
   - `drawBarracksDrillYard` (`HTML L3666–L3704`): 5 era 3D soldier sets sparring at `(386, 503)` & `(408, 506)` + 3-soldier formation rank at `(426, 503)`, `(439, 507)`, `(452, 511)` + era micro-VFX (melee sparks / musket volley smoke / cyan plasma flash). Suppress when `day1Fade > 0.65` OR a build job is active on the barracks plot; show full 5-soldier drill yard whenever the player owns a built `barracks` or `state.army.length > 0`.
   - `drawDay1FrontierLife` (`HTML L3714–L3765`): two Blender 3D `camp_tent_3d` pioneer camps at `(612, 542)` (`w=68`) and `(494, 514)` (`w=58`), rising campfire sparks & smoke, warm flickering campfire light pools at `[626, 538, 48]` & `[506, 512, 38]` during Rain/Snow/Dusk/Night, and 3 strolling `citizen_ancient` pioneers along `PIONEER_TRAIL` when `day1Fade >= 0.04`.

- [ ] **Step 4: Run test to verify Part 1 exports & hit-testing pass**

Run: `node --test tests/kingdom-panoramic-20261230.test.mjs`  
Expected: PASS.

---

### Task 4: Complete Canvas Renderer — Part 2 (Real-Plot AoE4 Construction, Walls, Flourishes, 4-Mode Auto Lighting, 7-State Weather & Diegetic World UI)

**Files:**
- Modify: `src/client/kingdom-panoramic-renderer.js`
- Modify: `tests/kingdom-panoramic-20261230.test.mjs`

**Interfaces:**
- Consumes: `src/client/kingdom-production.js` (`constructionDurationMs`, `plotProduction`), `src/client/kingdom-view.js` (`wallPhase`, `panoramicPlotAnchor`)
- Produces: Complete Layer 2, Layer 3, and Layer 4 rendering inside `createKingdomRenderer().render(...)`

- [ ] **Step 1: Add failing tests for real-plot flourish gating, wall scaffold anchors, and weather/lighting convergence in `tests/kingdom-panoramic-20261230.test.mjs`**

Add tests asserting:
1. `wallScaffoldPoints()` returns 3 coordinates covering the Southern Gatehouse `(806, 642)` + west/east curtain wall runs `(670, 618)` and `(906, 596)` when `wallPhase(state) === 'scaffold'`.
2. `plotFlourishTier(level)` returns `0` for levels `0..2`, `1` (braziers) for `3`, `2` (braziers + banners/finials) for `4`, and `3` (braziers + banners/finials + prosperity glow) for `>= 5`.
3. `hasJobAtAnchor(state, plotId)` truthfully detects active `state.buildJobs` entries for `'townhall'`, `'P01'..'P17'`, and `'walls'`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/kingdom-panoramic-20261230.test.mjs`  
Expected: FAIL (`plotFlourishTier is not exported`).

- [ ] **Step 3: Implement Layers 2, 3, and 4 inside `src/client/kingdom-panoramic-renderer.js`**

1. **Layer 2 — Truthful Owned Buildings, Walls, Flourishes & Live AoE4 Construction:**
   - Export pure helpers `plotFlourishTier(level)`, `wallScaffoldPoints()`, and `hasJobAtAnchor(state, plotId)`.
   - `drawDistrictUpgradeFlourishes` (adapted from `HTML L3026–L3099`):
     - Iterate over ALL real `state.plots` where `plot.level >= 3` AND `state.walls` (`level >= 1` renders built gatehouse banners/torch stands; `level >= 2` adds tall-wall twin flaming braziers, royal standards, and golden finials at `(806, 642)`!).
     - Use `DISTRICT_FLOURISHES[anchor.zone]` if mapped, or compute symmetric brazier (`x ± 26, y + 10`), banner (`x ± 24, y - 16`), and golden finial (`x, y - 34`) offsets directly from `panoramicPlotAnchor(plot.id)` so EVERY one of the 18 plots shows authentic Lv3/4/5 flourishes!
   - `drawPlotsAndBuildJobs` (ported verbatim from `HTML L2276–L2494`):
     - For EVERY active job in `state.buildJobs`:
       - Compute real progress `prog = clamp01(1 - Math.max(0, job.completesAt - nowClock) / Math.max(1, totalMs))`, `isNewBuild = (job.targetLevel || 1) === 1`, and `scafAlpha = prog < 0.16 ? prog / 0.16 : prog > 0.86 ? (1 - prog) / 0.14 : 1`.
       - **Rear Construction Layer (`HTML L2345–L2367`):** Draw compacted earth pad (on open terrace plots), stacked cut-stone blocks & timber beams, and rear 3D scaffolding (`timber` for ages `0..4`, `iron` for `5..6`, `cyber` for `7`).
       - **AoE4 Rising Building Sprite Reveal (`HTML L2369–L2412`):** On open terrace plots (`P01` and any newly-built clearing plot where `plot.id !== 'townhall' && plot.id !== 'walls'`), draw the real age-matched building sprite from `ageBuildings.ages[ageKey][job.type]` with directional morning shadow (`rgba(10,16,8,0.36)`); for `isNewBuild`, clip from bottom up using the prototype's **11-step jagged masonry-course roofline clip path (`riseP = clamp01((prog - 0.12) / 0.80)`, `cutY + jag`)** so the structure visibly rises course-by-course out of the scaffolding! Once built (`plot.id === 'P01'` or any open-terrace plot), keep the completed sprite grounded with shadow (`ctx.filter = 'brightness(1.07) contrast(1.03)'` on hover/select).
       - **Front Construction Layer (`HTML L2429–L2492`):** Draw rising front 3D scaffolding, Blender 3D swinging crane (`crane_timber`/`crane_steel`/`crane_holo`), **8 Blender 3D PBR builders** (**5 hammering** around the perimeter & elevated scaffold planks with ember sparks + **3 hauling** stone/timber back and forth), volumetric dust puffs, and the compact diegetic progress pill (`Building 45%` / `Upgrading 72%` + gold bar + live seconds countdown)!
       - **Completion Golden Sheen Sweep (`HTML L2415–L2426`):** For `1400ms` after a real job finishes (`triggerJobCompleteBurst`), draw an expanding warm gold radial `screen` glow + 14 outward dust puffs around the completed plot!
       - **Perimeter Wall Scaffolding:** When `job.plotId === 'walls'`, render scaffolding & working 3D builders across all 3 `wallScaffoldPoints()` (`(806, 642)`, `(670, 618)`, `(906, 596)`) so wall construction visibly spans the southern curtain wall & gatehouse!
     - For built plots without a job: draw forged-gold ground selection/hover ellipse (`HTML L2300–L2308`), plus clean level pill (`Lv N`) below the footprint.
     - For empty plots (`plot.level === 0 && !job`): keep empty ground clean EXCEPT show pulsing dashed gold/cyan surveyor outline + compact `+ Build Here` pill (`HTML L2311–L2331`) on `tutorialSiteId` (or `P01` when empty) and hover/selection ring on `hoveredId`/`selectedId` — ALL suppressed when `cinemaMode === true`!
2. **Layer 3 — Atmosphere, 4-Mode Dynamic Lighting (incl. Starlit Night) & All 7 Core Weather States:**
   - Port `drawAmbientChimneysAndBanners` (`HTML L2496–L2536`), `drawParticles` (`HTML L2538–L2569`, 160-element pre-allocated pool), `drawAtmosphere` (`HTML L2571–L2669` — includes 28 `sunMotes`, 9 drifting `ridgeMist` puffs, 4 soaring 3D `eagle_3d` / `drone_3d` flyers, 7 `BIRD_FLOCK` birds, and 2 drifting `cloudShadows`).
   - Port `drawDynamicLighting` (`HTML L3128–L3274`) + `drawHeadlightCone` (`HTML L3276–L3304`), extended cleanly for **Starlit Night (`lightW.night`)**:
     - Smoothly lerp `lightW.golden`, `lightW.dusk`, `lightW.night` toward `computeAutomaticLighting(...).target` with `k = 1 - Math.exp(-3.4 * dt)` (instant when `reducedMotion`).
     - Compute warm lamp intensity EXACTLY matching `HTML L3185`: `lampW = Math.min(1, dW + nW + gW * 0.36 + weatherW.rain * 0.44 + weatherW.snow * 0.56)` so city windows & torches softly glow with cozy warmth during daytime Rain and Alpine Snowfall too!
     - **Day-1 Ghost-Window Exclusion (`HTML L3194`):** When drawing the 69 `CITY_WINDOWS`, include `if (day1Fade > 0.5 && wy > 335 && wx > 230 && wx < 995) continue;` so ONLY the hilltop Chief's Longhouse & distant outer cottages light up during Day-1 Frontier (never floating windows in the open meadow!).
     - When `lightW.night > 0.02`: blend deep readable alpine moonlight indigo (`rgba(10, 20, 48, 0.36 * night)` — never pitch black!), elevate the 40 twinkling `DUSK_STARS` alpha up to `0.95`, add soft crescent moonlight sky glow (`x=230, y=78`), and light all 69 `CITY_WINDOWS`, 14 `WALL_TORCHES`, 9 `FUTURE_BIODOMES`, river lantern reflections, and moving vehicle/train headlights!
   - Port `drawWeatherLayer` (`HTML L3576–L3657`) using pre-allocated `RAIN_DROPS[245]`, `RIVER_RIPPLES[58]`, `SNOW_FLAKES[195]`, and extend cleanly for all 7 core `state.weather` states:
     - `rain` / `storm`: 245 slanted rain streaks (`len 16–35px`, `w 0.9–1.55px`, `alpha 0.26–0.56`) + 58 clipped double-ring river ripples (`maxR 6.5–12.3px`, `alpha 0.72`) + overcast sky tint; when `storm > 0.3 && !reducedMotion`, subtle distant high-altitude sheet lightning flash every `9–15s` (`alpha <= 0.16`, `180ms` decay).
     - `blizz`: 195 multi-depth alpine snowflakes + cool frost wash + warm window bloom.
     - `fog`: 14 slow drifting low-valley mist banks across `y = 380..680` drawn using the pre-baked `TEX.smokeLight` puff sprite (zero per-frame canvas allocations).
     - `sand`: warm ochre dust wash + diagonal sand streaks (`rgba(224, 178, 112, ...)`) reusing the `RAIN_DROPS` pool coordinates at shallow wind angle!
     - `heat`: warm solar-amber upper haze (`rgba(255, 196, 86, 0.14 * heat)`) + rising golden shimmer motes.
3. **Layer 4 — Diegetic World UI & Interactive Micro-Delights (Suppressed in `cinemaMode`):**
   - Port `drawDiegeticWorldUI` (`HTML L3343–L3480`) + `launchResourceOrbs` / `stepFlyingOrbs` (`HTML L2821–L2870`):
     - **Emerald Upgrade-Ready Chevron (`⬆`, `HTML L3413–L3425`):** ONLY on built plots where `getCosts(plot)` is currently affordable by `state.resources` and no job is running.
     - **Pulsing Visual Harvest Medallions (`HTML L3386–L3412`):** On active producer plots (`farm`, `lumber`, `quarry`, `mine`), show gentle pulsing resource medallions (`harvestHitBoxes`); clicking one OR periodic passive-income pulses launches 7 cubic Bézier **flying resource orbs** (`#kingdom-orb-layer` `.fly-orb`) arcing up into the matching `#resources` header chip (triggering `.pop` glow on the chip, `sfxHarvest()`, spark particles, and floating `+rate/s` pop-text — 100% visual celebration, ZERO fake resource addition outside `src/core/campaign.js`!).
     - **Train & Boat Click Micro-Delights (`HTML L4430–L4456`):** Clicking the moving 3D train (`lastTrainHitPos`, radius `30px`) triggers `sfxTrainHorn()`, 5 smoke/spark puffs, floating `"ROYAL EXPRESS"` text, and 5 gold visual orbs; clicking a moving 3D river boat (`lastBoatHitPos`, radius `26px`) triggers `sfxHarvest()`, floating `"RIVER BARGE"` text, and 4 visual orbs (purely visual/audio feedback, zero fake gold!).
     - **Hover Spotlight + Diegetic Nameplate Pill (`HTML L3430–L3460`):** Radial sunlit hover halo + forged-gold nameplate pill (`Name · Lv N ★★★`) plus RTS click command ripples (`#70e4ff` in Future, `#ffe08a` otherwise), floating pop-texts, and golden Age-Up shockwave!

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/kingdom-panoramic-20261230.test.mjs`  
Expected: PASS.

---

### Task 5: Create Inertial Pan/Zoom Camera, Cinema/Photo Mode & Kingdom Desktop Hotkeys (`src/client/kingdom-panoramic-camera.js`)

**Files:**
- Create: `src/client/kingdom-panoramic-camera.js`
- Modify: `tests/kingdom-panoramic-20261230.test.mjs`

**Interfaces:**
- Consumes: `WORLD_W = 1344`, `WORLD_H = 756` from `src/client/kingdom-panoramic-sim.js`
- Produces exports in `src/client/kingdom-panoramic-camera.js`:
  - `clampCameraBox(x, y, scale, viewportW, viewportH) -> { x, y, scale, baseScale }` (pure math, Node-testable!)
  - `worldPointToClient(wx, wy, cam, stageRect) -> [cx, cy]` and `clientPointToWorld(cx, cy, cam, stageRect) -> [wx, wy]` (pure round-trip math!)
  - `createKingdomCamera({ stageEl, canvasEl, svgWorldEl, onHover, onClickWorld, onCinemaChange, onHotkey, isReducedMotion, isActiveView })` returning controller:
    - `fit(reset?: boolean, smooth?: boolean) -> void`
    - `focusWorldPoint(wx: number, wy: number, zoomMult?: number) -> void`
    - `reset(smooth?: boolean) -> void`
    - `step(dt: number) -> void` (runs inertial damping & applies identical CSS `translate3d(x, y, 0) scale(scale)` transform to BOTH `canvasEl` AND `svgWorldEl` so canvas landmarks and transparent SVG plot hit-targets stay pixel-locked!)
    - `setCinemaMode(on: boolean) -> void` (toggles `#app.kingdom-cinema-mode`, sets `inert` on `header`, `#nav`, `#dock`, `#panel`, `#tutorial-banner`, `#kingdom-hero-card`, manages 3s idle-dim on `#kingdom-cinema-bar`)
    - `isCinemaMode() -> boolean`
    - `exportSnapshotPng(filename: string) -> void` (downloads full `1344×756` PNG directly from `canvasEl.toDataURL('image/png')`)
    - `screenToWorld(clientX, clientY) -> [wx, wy]`
    - `worldToScreen(wx, wy) -> [sx, sy]`
    - `destroy() -> void`

- [ ] **Step 1: Add failing camera math round-trip tests in `tests/kingdom-panoramic-20261230.test.mjs`**

Add test asserting:
1. At Desktop `1280×720` and Mobile Landscape `825×375` and `933×424`, `clampCameraBox(0, 0, 0.1, vw, vh)` enforces `scale >= baseScale` (`Math.max(vw / 1344, vh / 756)`) and covers the entire viewport with zero exposed edges (`x <= 0`, `y <= 0`, `x + 1344 * scale >= vw - 1e-6`, `y + 756 * scale >= vh - 1e-6`).
2. `clientPointToWorld(...worldPointToClient(584, 298, cam, rect), cam, rect)` round-trips back to `[584, 298]` within `1e-6` at both `1.0×` and `1.85×` zoom with non-zero pan offset!

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/kingdom-panoramic-20261230.test.mjs`  
Expected: FAIL (`Cannot find module '../src/client/kingdom-panoramic-camera.js'`).

- [ ] **Step 3: Implement `src/client/kingdom-panoramic-camera.js`**

Port camera physics & pointer handling cleanly from `HTML L1740–L1828`, `HTML L4342–L4515`, and Cinema Mode / Hotkeys from `HTML L4612–L4795`:
1. Mouse drag with `4px` drag threshold (clicks `< 4px` call `onClickWorld(wx, wy)`; drags pan with velocity inertia), mouse wheel zoom (`1.0×` to `2.25×` anchored on cursor), double-click on a plot calls `focusWorldPoint(x, y, 1.24)` and double-click on empty ground calls `reset(true)`, 1-finger touch pan + 2-finger touch pinch-zoom.
2. Under `isReducedMotion()`: snap camera immediately (`x = tx; y = ty; scale = tScale`) instead of spring-gliding.
3. Apply exact identical `transform: translate3d(${cam.x.toFixed(2)}px, ${cam.y.toFixed(2)}px, 0) scale(${cam.scale.toFixed(5)})` with `transformOrigin: '0 0'` to BOTH `canvasEl` and `svgWorldEl` (`viewBox="0 0 1344 756"`, width `1344px`, height `756px`) whenever `isActiveView()` is true — while `fitScene()` keeps parent `#frame` at neutral `width: 100%; height: 100%; transform: none;` so there is ZERO double-transform!
4. Bind Kingdom-scoped desktop hotkeys on `keydown` (strictly ignore if `!isActiveView()`, or if target is `INPUT`/`TEXTAREA`/`SELECT`, or if `#build-confirm`, `#retreat`, or `#confirm-dialog` is open):
   - `c` / `C` → toggle Cinema Mode
   - `d` / `D` → `onHotkey('end-day')`
   - `h` / `H` → `onHotkey('hero')`
   - `m` / `M` → `onHotkey('toggle-audio')`
   - `Space` / `0` → `reset(true)` (only when not focused on a button!)
   - `Escape` → if `isCinemaMode()`, exit Cinema Mode & `event.stopImmediatePropagation()` so it does NOT also close panels or leave Kingdom!

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/kingdom-panoramic-20261230.test.mjs`  
Expected: PASS.

---

### Task 6: Create Continuous Living Procedural Kingdom Soundscape (`src/client/kingdom-ambient-audio.js` + `src/client/audio.js`)

**Files:**
- Modify: `src/client/audio.js:1-114` (add one 4-line read-only export `getAudioNodes()`)
- Create: `src/client/kingdom-ambient-audio.js`
- Modify: `tests/kingdom-panoramic-20261230.test.mjs`

**Interfaces:**
- Consumes: `getAudioNodes()` from `src/client/audio.js`
- Produces:
  - `getAudioNodes() -> { ctx, sfx, suspended, muted, sfxVolume }` in `src/client/audio.js`
  - `createKingdomAmbientAudio()` in `src/client/kingdom-ambient-audio.js`:
    - `step({ now, active, weatherProfile, duskWeight, nightWeight, activeBuildJobs, reducedMotion }) -> void`
    - `suspend() -> void` (immediately ramps all ambient bed gains to `0` cleanly when leaving Kingdom or backgrounding)
    - `sfxHarvest() -> void`
    - `sfxUpgradeComplete() -> void`
    - `sfxAgeUp() -> void`
    - `sfxTrainHorn() -> void`
    - `sfxBoatBell() -> void`
    - `sfxClick() -> void`

- [ ] **Step 1: Add failing test for audio bridge & safe headless suspension in `tests/kingdom-panoramic-20261230.test.mjs`**

Add test asserting:
1. `getAudioNodes()` returns `{ ctx: undefined, sfx: undefined, suspended: false, muted: true, sfxVolume: 0 }` after `resetAudioForTest()`.
2. `createKingdomAmbientAudio()` can call `step(...)`, `suspend()`, `sfxHarvest()`, `sfxAgeUp()`, `sfxClick()` safely in Node without `AudioContext` (zero exceptions), and `tests/audio-background.test.mjs` remains 100% green.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/kingdom-panoramic-20261230.test.mjs`  
Expected: FAIL (`getAudioNodes is not exported` / module not found).

- [ ] **Step 3: Add `getAudioNodes()` to `src/client/audio.js` and implement `src/client/kingdom-ambient-audio.js`**

1. At the bottom of `src/client/audio.js`, add ONLY:
   ```js
   export function getAudioNodes() {
     return { ctx, sfx, suspended: appSuspended, muted: soundMuted, sfxVolume: soundVolume };
   }
   ```
   (Do NOT modify any existing function in `src/client/audio.js`!)
2. In `src/client/kingdom-ambient-audio.js`, port verbatim from `HTML L3767–L3912` and `HTML L2680–L2699`, routing ALL ambient bed gains and foley oscillators into `nodes.sfx` (never straight to `ctx.destination`!) so the player's Settings SFX volume slider, mute toggle, and `suspendAudio()` control everything automatically:
   - Lazy-init continuous looping pink-noise river murmur (`lowpass 420Hz`), alpine breeze (`bandpass 680Hz`), and Passing Rain/Storm patter (`highpass 1400Hz` + `bandpass 2600Hz`) ONLY on first `step()` when `active && nodes.ctx?.state === 'running' && !nodes.suspended && !nodes.muted && nodes.sfxVolume > 0`.
   - Whenever `!active || nodes.suspended || nodes.muted || !(nodes.sfxVolume > 0)`, ramp river/breeze/rain gains smoothly to `0` (`setTargetAtTime(0, now, 0.12)`) and skip cricket/hammer/saw pulses.
   - When active:
     - Modulate breeze & rain gains dynamically from `weatherProfile` (`rain`, `storm`, `windMult`, `sand`).
     - Trigger gentle dusk/night cricket chirps (`playCricketChirp`) when `duskWeight + nightWeight > 0.35 && weatherProfile.rain < 0.35`.
     - Trigger live AoE4 hammer taps (`playHammerTap`) and timber-saw rasps (`playSawRasp`) ONLY while `activeBuildJobs > 0`.

- [ ] **Step 4: Run audio tests to verify pass**

Run: `node --test tests/kingdom-panoramic-20261230.test.mjs tests/audio-background.test.mjs`  
Expected: PASS.

---

### Task 7: Wire DOM, Hero Card, Settings Toggle, Lifecycle & Era-Adaptive CSS (`index.html`, `src/client/main.js`, `src/client/game.css`, `src/client/polish.css`)

**Files:**
- Modify: `index.html:24-84`
- Modify: `src/client/main.js` (imports around L13, state/controllers around L320, Settings toggle around L1570, `kingdom()` L1753–L2321, `measureFrame()`/`fitScene()` L2323–L2396, `render()` L11369–L11450, `paintLiveWorld()`/`installLifecycle()` L12073–L12182, click/back handlers L12598–L12666)
- Modify: `src/client/game.css` (append Kingdom panoramic section cleanly at bottom — do NOT alter non-Kingdom rules!)
- Modify: `src/client/polish.css` (append Kingdom panoramic Era-chrome, Hero Card, Cinema Mode & mobile overrides cleanly at bottom — do NOT delete or alter lines 1993–2112 asserted by `visual-responsive-20261018.test.mjs` L380–385 or `workstream5-polish-20261213.test.mjs` L51!)

**Interfaces:**
- Consumes: Tasks 1–6 (`kingdom-view.js`, `kingdom-panoramic-sim.js`, `kingdom-panoramic-renderer.js`, `kingdom-panoramic-camera.js`, `kingdom-ambient-audio.js`) + existing `portraitCard` from `src/client/portraits.js` + existing `gameIconElement` from `src/client/game-icons.js`
- Produces: Complete live Kingdom screen inside the real app while keeping EVERY other view and EVERY existing DOM contract intact.

- [ ] **Step 1: Add DOM containers to `index.html`**

1. Inside `#frame` (right after `<canvas id="adventure-fx" aria-hidden="true"></canvas>` at L27):
   ```html
   <canvas id="kingdom-canvas" width="1344" height="756" hidden aria-hidden="true"></canvas>
   ```
2. Inside `#stage-field` (right after `<div id="tutorial-banner" ...></div>` at L34, before `<div id="gate" hidden>`):
   ```html
   <div id="kingdom-orb-layer" hidden aria-hidden="true"></div>
   <div id="kingdom-hover-tip" hidden aria-hidden="true">
     <div class="ht-top"><span id="kht-name"></span><span id="kht-lv" class="ht-lv"></span></div>
     <div id="kht-sub" class="ht-sub"></div>
     <div id="kht-act" class="ht-act"></div>
   </div>
   <button id="kingdom-hero-card" type="button" hidden data-choice="kingdom-open-hero" aria-label="Open Hero Hall"></button>
   <div id="kingdom-age-banner" hidden role="status" aria-live="polite">
     <div class="ab-eyebrow">New Era Dawned</div>
     <div class="ab-title" id="kingdom-age-banner-title"></div>
     <div class="ab-sub" id="kingdom-age-banner-sub"></div>
   </div>
   <div id="kingdom-cinema-bar" hidden role="toolbar" aria-label="Cinema mode controls">
     <button type="button" id="kingdom-snapshot-btn" data-choice="kingdom-snapshot">📷 Snapshot</button>
     <button type="button" id="kingdom-cinema-exit-btn" data-choice="kingdom-cinema-exit">✕ Exit Cinema (C)</button>
   </div>
   ```

- [ ] **Step 2: Wire Panoramic Kingdom engine into `src/client/main.js`**

Follow these exact surgical edits (do NOT rewrite unrelated functions in `main.js`!):
1. **Imports (near L13):** Import `isDay1FrontierState`, `kingdomEraTheme`, `panoramicPlotAnchor` from `./kingdom-view.js`, `calcKingdomPower`, `readLightingPref`, `writeLightingPref`, `weatherVisualProfile`, `WORLD_W`, `WORLD_H` from `./kingdom-panoramic-sim.js`, `createKingdomRenderer` from `./kingdom-panoramic-renderer.js`, `createKingdomCamera` from `./kingdom-panoramic-camera.js`, and `createKingdomAmbientAudio` from `./kingdom-ambient-audio.js`.
2. **Module singletons (near L320):**
   - `let kingdomLightingPref = readLightingPref();`
   - `let kingdomRenderer = null; let kingdomCamera = null; let kingdomAudio = null; let kingdomLastAge = null; let kingdomLastJobIds = new Set(); let kingdomIdleSec = 0;`
   - Helper `ensureKingdomEngine()` that lazily creates `kingdomAudio`, `kingdomRenderer`, and `kingdomCamera` bound to `$('kingdom-canvas')`, `$('world')`, `$('stage-field')`, `$('kingdom-orb-layer')`, calling `kingdomRenderer.preload()`.
3. **Settings Toggle (`kind === 'settings'`, near L1595):**
   - Add a clean button card inside `.settings-panel` (`data-choice="settings-kingdom-lighting"`):
     - Text: `Kingdom Lighting: ${kingdomLightingPref === 'day' ? 'Always Day' : 'Auto Day/Night Cycle'}`
     - On click: `kingdomLightingPref = writeLightingPref(kingdomLightingPref === 'day' ? 'auto' : 'day'); render();`
     - Note: Does NOT call `act('SETTINGS', ...)` and does NOT touch `state.settings`!
4. **Update `kingdom()` (L1753–L2121):**
   - Keep `const painting = kingdomPainting(state); showTerrain(painting.file, ...);` and `$('terrain').dataset.wallKind/wallPhase/wallStamps` + `paintMaterialWalls(world, geo, matrix, 'back')` and `'front'` intact.
   - Keep all existing inspector panel code (`L2122–L2321`: `kingdomActionSheet`, `kingdomBuildSite`, selected plot upgrade/build/production/timer readouts, `say(...)`) 100% intact!
   - Replace ONLY the old SVG building-sprite / isometric-projection drawing loop (`L1763–L2118`) so that for each of the 18 real plots in `contract.geometry.kingdom.sites`, its accessible transparent hit-target `<g class="plot" data-plot="..." data-choice="site:..." role="button" tabindex="0">` is positioned at its exact verified panoramic anchor `const a = panoramicPlotAnchor(plot.id)` (`ellipse` or 4-corner polygon centered at `(a.x, a.y)` with radii `(a.rx, a.ry)` inside `viewBox="0 0 1344 756"`), preserving:
     - `data-pad-state`, `data-pad`, `data-site-art` via `plotPresentation(...)`
     - Transparent semantic hooks (`plot-lot-stakes`, `kingdom-map-progress`, `data-map-build-timer`, `kingdom-level-badge`, `kingdom-float-tick`) with `opacity="0"` (visually painted in 3D/HD on `#kingdom-canvas` while keeping DOM/accessibility & `workstream5-polish-20261213.test.mjs` L41–48 100% satisfied!).
   - Also append a transparent accessible `<g class="plot plot-walls" data-plot="walls" data-choice="site:walls" role="button" tabindex="0" aria-label="Kingdom Walls level ...">` at `panoramicPlotAnchor('walls')` (`(806, 642)`), clicking which opens `kingdomActionSheet = true; setPanel(true); render();`.
   - Call `ensureKingdomEngine()`, sync `#kingdom-hero-card` (using `portraitCard(state.hero.class, state.age)` — face-centered crop, Hero Name, Class, `Lv ${state.hero.level}`, live `⚔ Power ${calcKingdomPower(state)}`), and if `kingdomLastAge !== null && state.age > kingdomLastAge`, call `kingdomRenderer.triggerAgeTransition(kingdomLastAge, state.age)`, show `#kingdom-age-banner` for `3.6s`, and call `kingdomAudio.sfxAgeUp()`. Update `kingdomLastAge = state.age`.
   - Detect newly completed real jobs by comparing `kingdomLastJobIds` with current `state.buildJobs`; for any job ID that just completed on a plot, call `kingdomRenderer.triggerJobCompleteBurst(plotId, newLevel)` and `kingdomAudio.sfxUpgradeComplete()`.
5. **End-Day Sweep Hook:** Inside `act(type, payload)` when `type === 'END_DAY'` succeeds and `view === 'kingdom'`, call `kingdomRenderer?.triggerEndDaySweep()`.
6. **Camera & Canvas Sizing (`measureFrame()` & `fitScene()`, L2323–L2396 — ZERO Double-Transform!):**
   - When `view === 'kingdom'`:
     - Set `frameFit.sourceSize = [WORLD_W, WORLD_H]` (`[1344, 756]`), show `$('kingdom-canvas').hidden = false`, `$('kingdom-orb-layer').hidden = false`, `$('kingdom-hero-card').hidden = false`, hide `#terrain` visually (`opacity: 0`) so the sharp panoramic canvas fills `#stage-field` seamlessly with zero letterboxing!
     - **CRITICAL (avoid double-transform):** Inside `fitScene()`, when `view === 'kingdom'`, set `#frame` to neutral full-viewport (`frame.style.width = '100%'; frame.style.height = '100%'; frame.style.transform = 'none';`), set `$('world').style.width = '1344px'`, `$('world').style.height = '756px'`, `$('world').setAttribute('viewBox', '0 0 1344 756')`, and call `kingdomCamera?.fit(false, false)` so `kingdomCamera` is the SOLE owner of `translate3d(x, y, 0) scale(scale)` on `#kingdom-canvas` and `#world`!
   - When `view !== 'kingdom'`:
     - Immediately set `$('kingdom-canvas').hidden = true`, `$('kingdom-orb-layer').hidden = true`, `$('kingdom-hover-tip').hidden = true`, `$('kingdom-hero-card').hidden = true`, `$('kingdom-age-banner').hidden = true`, `$('kingdom-cinema-bar').hidden = true`, restore `#terrain` opacity, exit Cinema Mode if active (`kingdomCamera?.setCinemaMode(false)`), clear custom inline styles on `#world` (`$('world').style.transform = ''; $('world').style.width = ''; $('world').style.height = '';`), let `fitScene()` apply `#frame`'s normal transform, and call `kingdomAudio?.suspend()`.
7. **Render & Dock Wiring (`render()`, L11370–L11442):**
   - Set `$('app').dataset.kingdomEra = state ? kingdomEraTheme(state.age) : 'ancient';` (`ancient | medieval | industrial | modern | future` matching the 5 prototype Era chrome palettes!).
   - In `#dock` when `view === 'kingdom'` and `!menuSheet && !resourceSheet && !panel.classList.contains('open')`: keep existing `Manage Kingdom` (`data-choice="kingdom-actions-open"`), plus add `End Day` (`data-choice="kingdom-end-day"`, calls `act('END_DAY', {})`) and `Cinema Mode` (`data-choice="kingdom-cinema"`, calls `kingdomCamera.setCinemaMode(true)`).
8. **60fps Frame Stepping (`paintLiveWorld()` L12073–L12098 & `frameClock` L12100–L12112):**
   - Keep `if (state.buildJobs.length > 0 && typeof stepKingdomWorkersInPlace === 'function') stepKingdomWorkersInPlace();` intact!
   - Add `stepKingdomPanoramic(sampleDt)` inside the `view === 'kingdom'` branch of `paintLiveWorld()` (never calling `replaceChildren`!): steps `kingdomCamera.step(dt)`, `kingdomRenderer.render(...)`, and `kingdomAudio.step(...)`.
   - Also render one static frame immediately inside `kingdom()` after `preload()` resolves so reduced-motion mode & initial frame draw immediately even while paused!
9. **Back/Escape & Legacy `#world` Click Listener Replacement (`rebornHandleBack` L12598 & `$('world').addEventListener('click')` L12651–L12666):**
   - In `rebornHandleBack`: if `view === 'kingdom' && kingdomCamera?.isCinemaMode()`, call `kingdomCamera.setCinemaMode(false)` and `return true` before closing panel or leaving Kingdom!
   - **CRITICAL (`main.js` L12651–L12666):** Update the legacy `$('world').addEventListener('click', ...)` handler so during `view === 'kingdom'` it converts pointer coords via `kingdomCamera.screenToWorld(event.clientX, event.clientY)` and queries `kingdomRenderer.hitTestLandmark(wx, wy, state)` (NEVER `inverse(contract.geometry.kingdom.worldToSource, ...)`!), sets `window.rebornPick = { point: [wx, wy], site: hit.id }`, and handles `plot` / `walls` / `train` / `boat` / empty-ground command ripple cleanly!

- [ ] **Step 3: Add Kingdom Panoramic CSS to `src/client/game.css` and `src/client/polish.css`**

1. Append clean `#app[data-view="kingdom"]`-scoped styles to `src/client/game.css` (copying exact colors, all **5** Era chrome variables, `#kingdom-hover-tip`, `#kingdom-hero-card`, `#kingdom-age-banner`, `#kingdom-cinema-bar`, `#kingdom-orb-layer` `.fly-orb`, `.res-chip.pop`, and `.kingdom-cinema-mode` GPU-composited transitions from `panoramic-hd-kingdom-prototype.html` `HTML L59–L83`, `L213–L256`, `L468–L485`, `L548–L552`, `L611–L669`, `L737–L774`, `L827–L845`):
   - All **5** Era CSS palettes on `#app[data-view="kingdom"][data-kingdom-era="ancient|medieval|industrial|modern|future"]` (exact prototype hex tokens!).
   - `#app[data-view="kingdom"] #terrain { opacity: 0; pointer-events: none; }`
   - `#app[data-view="kingdom"] #kingdom-canvas { position: absolute; left: 0; top: 0; width: 1344px; height: 756px; transform-origin: 0 0; z-index: 1; display: block; }`
   - `#app[data-view="kingdom"] #world { z-index: 2; }` with `.plot` stroke transparent unless `:focus-visible`.
   - `#kingdom-hero-card`: positioned bottom-left (`left: 76px; bottom: 12px;` desktop — clear of the `56px` left `#nav` rail!; on `@media (max-width: 959px), (max-height: 500px)` compact `left: 68px; bottom: 8px; width: 204px; min-height: 48px;` and hidden smoothly whenever `#panel.open` on short mobile viewports so it never overlaps `#panel` or `#tutorial-banner`!).
   - `#kingdom-cinema-bar`: fixed bottom-center pill with `min-height: 44px` (`48px` mobile), `opacity: 0.24` idle-dim and `1` on hover/focus.
   - Reduced-motion rules under BOTH `@media (prefers-reduced-motion: reduce)` AND `#app[data-reduced-motion="on"]`.
2. In `src/client/polish.css`: **DO NOT delete or alter existing lines 1993–2112** (pinned by `visual-responsive-20261018.test.mjs` L380–385, `round3-repairs-20261221.test.mjs` L165, and `workstream5-polish-20261213.test.mjs` L51). Append only additive Era-chrome border/accent styling for `#app[data-view="kingdom"] header`, `#dock`, and `#panel` at the end of `polish.css`.

- [ ] **Step 4: Syntax-check modified client modules & run tests**

Run:
```powershell
node --check src/client/main.js
node --check src/client/kingdom-view.js
node --check src/client/kingdom-panoramic-sim.js
node --check src/client/kingdom-panoramic-renderer.js
node --check src/client/kingdom-panoramic-camera.js
node --check src/client/kingdom-ambient-audio.js
```
Expected: All 6 exit code `0`.

---

### Task 8: Full Automated Regression Suite, Asset Closure & Standalone Build Gate

**Files:**
- Verify: ALL `tests/*.test.mjs`, `scripts/asset-dependencies.mjs`, `scripts/build.mjs`

- [ ] **Step 1: Verify 100% static asset closure**

Run: `node scripts/asset-dependencies.mjs`  
Expected: JSON output contains `"missing": []`, `"unresolvedTemplates": []`, `61` files under `assets/derivatives/kingdom-panoramic-20261230/`, and `85` files under `assets/derivatives/hero-hall-v5-20261228/`.

- [ ] **Step 2: Run the entire Node test suite**

Run: `npm test`  
Expected: **100% PASS, 0 failures** across all tests (including `kingdom-panoramic-20261230.test.mjs`, `asset-dependencies.test.mjs`, `four-repairs-20261017.test.mjs`, `workstream5-polish-20261213.test.mjs`, `visual-responsive-20261018.test.mjs`, `round3-repairs-20261221.test.mjs`, `adventure-living-map-polish.test.mjs`, `audio-background.test.mjs`, `hero-room-20261011.test.mjs`, `portrait-cards-20261004.test.mjs`, `scene-placement.test.mjs`, `visual-placement-20261004.test.mjs`).

- [ ] **Step 3: Run standalone production web build**

Run: `npm run build`  
Expected: Exits `0` with `"Built standalone dist with ... local assets and no network references."` and `dist/dependency-closure.json` reports `"missing": []`, `"escaping": []`, `"networkDependency": false`.

---

### Task 9: Multi-Viewport Live Playwright Visual, Interactive & Performance QA

**Files:**
- Create temporary verification captures in `qa/kingdom-panoramic-20261230/` (or remove temporary captures if not requested to keep; do NOT leave stray files in repo root or `.playwright-mcp/`).

- [ ] **Step 1: Launch local dev server and inspect Desktop `1280×720` across all Kingdom states**

Start `npm run dev` (or static server on `127.0.0.1`), open in Playwright/Chromium, verify **0 console errors and 0 uncaught page errors**, and visually inspect screenshots for ALL of the following:
1. **Fresh Campaign (Age 0 · Stone Age, Day 1):**
   - Day-1 Early Frontier sunlit meadow panorama renders sharply (no blur, no letterboxing).
   - 3D Pioneer Camp Tents, crackling campfires, grazing sheep, and walking pioneers animate smoothly.
   - `#kingdom-hero-card` shows the Hero Hall V5 `ancient` portrait cleanly cropped, `Lv 1`, and live Kingdom Power.
2. **Real AoE4 Construction & Settlement Growth:**
   - Click `P01` (`[data-plot="P01"]`) → Build picker opens cleanly → Build `Lumber Camp` → Confirm.
   - Mid-build screenshot proves live 4-stage timber scaffolding, Blender 3D swinging crane, 3–4 orbiting 3D builders, dust puffs, and live countdown timer.
   - Post-build screenshot proves smooth cross-fade into the full Stone Age settlement panorama, Lv 1 badge, and periodic visual resource orbs arcing to the Wood chip.
3. **All Era Progression (`Stone` 0, `Medieval` 3, `Industrial` 5, `Future` 7):**
   - Verify Medieval spinning 3D windmill over halo-free clean plate, Barracks 3D sparring knights, and Royal Gold HUD chrome.
   - Verify Industrial seamless articulated curving 3D steam train passing through bridge front-truss arch occlusion and behind northern trees.
   - Verify Future hovercars, spinning 3D wind turbines over clean plates, cyber scaffolding, Exo-Guard drills, and Titanium/Cyan HUD chrome.
4. **Automatic Weather & Automatic Day/Sunset/Dusk/Night Cycle:**
   - Verify `END_DAY` triggers the smooth dusk → Starlit Night → dawn sweep and rolls `state.weather`.
   - Verify `rain` (slanted streaks + clipped double-ring river ripples), `blizz` (snowfall + warm glowing windows), `fog` (valley mist), and `night`/`dusk` (69 lit windows, 14 wall torches, vehicle/train headlights, 40 alpine stars).
   - Open Settings → toggle `Kingdom Lighting: Always Day` → return to Kingdom and confirm bright Morning stays locked.
5. **Camera Pan/Zoom, Cinema Mode & Hotkeys:**
   - Wheel zoom + drag pan + `Space` reset; confirm clicking `[data-plot="townhall"]` while zoomed hits Town Hall accurately.
   - Press `C` (or click `📷`) → HUD fades out cleanly, `inert` applied, only `#kingdom-cinema-bar` visible, zero `+ Build` or hover overlays; press `Esc` → HUD returns cleanly without leaving Kingdom.

- [ ] **Step 2: Inspect Compact Mobile Landscape (`825×375` and `933×424`)**

Verify at BOTH `825×375` and `933×424`:
- Zero horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`), zero topbar clipping.
- `#nav` left rail, `#kingdom-hero-card`, `#dock`, `#tutorial-banner`, and open `#panel` never overlap or clip off-screen.
- All interactive buttons maintain `>= 48px` touch target height.

- [ ] **Step 3: Cross-Screen Non-Regression & Cleanup**

Navigate `Kingdom → Hero Hall → Adventure → Army → War → Forge → Market → Home → Continue → Kingdom`, verifying:
- Zero console/page errors on every screen.
- `#kingdom-canvas`, `#kingdom-hero-card`, `#kingdom-orb-layer`, and Kingdom ambient audio completely hide/suspend off Kingdom and cleanly resume on return.
- Stop the dev server cleanly and remove any stray temporary browser artifacts.
