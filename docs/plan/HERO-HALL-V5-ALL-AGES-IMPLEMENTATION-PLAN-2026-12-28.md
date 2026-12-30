# Ages of Dominion Reborn — Hero Hall V5 Redesign & All-Ages Synchronization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Date:** 2026-12-28  
**Status:** Owner-approved Master Studio V5 visual blueprint (`1B + 2A + 3C + 4A + 5A+ + 6C`) extended to synchronize **all 8 Campaign Ages (`0..7`) / 4 Kit Eras (`ancient`, `medieval`, `powder`, `mech`)**.  
**Goal:** Ship the owner-approved V5 Hero Selection (`2A`), Hero Hall & Equipment (`3C + 4A`), Armory Inventory with Visual Side-by-Side Comparison (`5A+`), Grand 3-Path Skill Tree & Live Spellbook (`6C`), and Modern Live-Icon Resource Bar across **all 8 Campaign Ages**, replacing legacy photorealistic hero plates, mismatched portraits, `chamber-armory.png`, and pasted worn-gear body stickers with unified `1B` semi-realistic painted RPG artwork and synchronized Sovereign Kingdom Overlook halls.  
**Architecture:** Every Hero Hall screen renders inside the existing `1376×768` SVG world stage (`#world`) paired with the semantic HTML HUD layer (`#scene-ui.hero`) and `#resources` header, preserving all campaign core reducers (`src/core/campaign.js`, `src/core/rules.js`), save serialization, Forge anvil previews, and Tactical/Adventure combat rigs untouched. All hero bodies (`8 classes × 4 kit eras = 32`), 1:1 portraits (`8 × 4 = 32`), and Sovereign Overlook Hall backdrops (`4 architectural eras`) share frozen `1376×768` compass-dais geometry (`daisCenter = [688, 582]`, inventory shift `-312px` → `376px`) and the canonical **Royal Sapphire Blue & Burnished Gold Crown-Compass Kingdom Crest**.  
**Tech Stack:** Vanilla ES Modules (`src/client/*.js`, `src/core/*.js`), JSON asset catalogs (`src/data/*.json`), modern CSS (`src/client/game.css`, `src/client/polish.css`), Python 3.13 + Pillow/OpenCV/NumPy image processing pipeline, Node test runner (`npm test`), `scripts/asset-dependencies.mjs`, and Playwright/Chromium multi-viewport QA.  
**Spec / Authoritative References:** All locked V5 reference files live exclusively in `docs/plan/references/hero-hall-redesign-20261228/`:
- **Interactive Master Studio V5 (Single Source of Truth):** `docs/plan/references/hero-hall-redesign-20261228/hero-hall-v5-master-studio.html`
- **Approved Medieval Hero Hall `3C` (`1376×768`):** `docs/plan/references/hero-hall-redesign-20261228/hall_3c_unified_banner.jpg`
- **Canonical Kingdom Banner Shield Crest (`320×640`):** `docs/plan/references/hero-hall-redesign-20261228/kingdom_banner_canonical.png`
- **Approved Medieval `1B` Grounded Full-Body Heroes (`W×816` RGBA, 8 classes):** `docs/plan/references/hero-hall-redesign-20261228/heroes/hero_{knight,ranger,warlock,mage,paladin,barbarian,necromancer,healer}_grounded.png`
- **Clean No-Shadow Cutouts (`W×760` RGBA, 8 classes):** `docs/plan/references/hero-hall-redesign-20261228/heroes-clean/hero_*_clean.png`
- **Approved Medieval 1:1 Dead-Centered Portraits (`320×320` RGB, 8 classes):** `docs/plan/references/hero-hall-redesign-20261228/portraits/port_{knight,ranger,warlock,mage,paladin,barbarian,necromancer,healer}.jpg`
- **Approved `1376×768` Target Reference Renders (9 screens):** `docs/plan/references/hero-hall-redesign-20261228/screens/v5-*.png`
- **Exact Cutout, Grounding, Portrait & Banner Pipelines:** `docs/plan/references/hero-hall-redesign-20261228/scripts/build_v5_all8_heroes.py` and `unify_hall3c_banners.py`

---

## Global Constraints

1. **Art Style Lock (`1B` Semi-Realistic Painted RPG Champions):** Every single hero full-body plate (`32`), portrait (`32`), and Hero Hall (`4`) MUST share V5's unified semi-realistic painted ink-contour RPG illustration style. Zero photorealistic cosplay photography, zero flat cartoon/SVG silhouettes, zero legacy `mock-led-20261016` hero plates or `design-preview/art/hero-*-medieval.webp` fallbacks.
2. **All-Ages Synchronization (`8 Ages → 4 Kit Eras`):** Every campaign age `0..7` MUST resolve cleanly via `kitEra(age)`:
   - Ages `0` (`Stone Age`), `1` (`Bronze Age`), `2` (`Iron Age`) → `ancient`
   - Age `3` (`Medieval Age`) → `medieval` (**use approved V5 assets verbatim — do NOT alter or regenerate!**)
   - Ages `4` (`Gunpowder Age`), `5` (`Industrial Age`) → `powder`
   - Ages `6` (`Modern Age`), `7` (`Future Age`) → `mech`
3. **1:1 Portrait ↔ Full-Body Sync Across All Views & Ages:** Every hero portrait shown in Hero Selection (`2A`), Adventure Map HUD (`paintAdventureHeroPanel`), and Tactical Battle Plaque (`paintTacticalHeroPlaque`) MUST come from the exact same `1B` artwork as the hero's full-body figure for the current `kitEra(state.age)`. Fix Knight's legacy `minAge: 3` Stone Age fallback so all 8 classes resolve immediately at Age `0`.
4. **Unified Kingdom Banner Lock:** Every Hero Hall's 4 hanging pillar banners AND every hero's tabard/cape/shield/war-banner across all 4 eras MUST bear the **Royal Sapphire Blue & Burnished Gold Crown-Compass Shield Crest** (`kingdom_banner_canonical.png` / `brand-crest.webp`). Zero mismatched crimson/green/lion/fleur-de-lis emblems.
5. **Class Costume & Weapon Authenticity:** Every class keeps its bare-headed noble champion identity and authentic era-evolved silhouette & weapon across all 4 eras — zero knight plate/greatswords on Ranger, Warlock, Mage, Barbarian, or Healer; zero closed face-hiding helmets on any hero; every staff ends cleanly AT or ABOVE the boot soles (`staffExtendedBelowBoots === 0`).
6. **Zero Worn-Gear Stickers on Hero Figures (Hero Hall & War Defense):** Equipping gear MUST NEVER paste weapon, helm, armor, offhand, boot, or accessory sticker overlays (or punch SVG body/weapon/boot masks) onto the Hero Hall standing figure (`drawHeroRoom()` in `src/client/hero-room.js`) OR the deployed War Defense hero (`paintDefenseEntities()` in `src/client/main.js` lines 9976–9979). Equipped gear is shown cleanly in the 6 glowing rarity-bordered sockets (`4A` flanking pillars and `5A+` left rail), while stat calculations, save persistence, Forge anvil previews (`forgeWeaponPreviewArt`/`forgeWeaponPreviewPose`), and `actor.js` combat rigs remain intact.
7. **Frozen 3-Mode Dais Grounding Geometry (`footX === 688 + hallX`):** All 4 Era Halls MUST be `1376×768` with the circular floor compass dais centered at **`X = 688px (50.0%)`, `Y = 582px` (`24.22%` from bottom)**. Every grounded hero plate MUST be `W × 816` RGBA (`760px` figure + `56px` = `6.86%` perspective contact shadow pad, `foot = [0.50, 0.931373]`) so switching class or age never shifts or floats the hero. Across all 3 layout modes, hero soles stay dead-center on the compass bullseye:
   - Normal / Selection (`!inventoryMode && !panelOpen`): `hallX = 0`, `footX = 688` (`50.0%`).
   - Right Slot Sheet Open (`!inventoryMode && panelOpen`): `hallX = -218`, `footX = 470` (`34.16%`, preserves right-panel clearance & `workstream5-polish-20261213.test.mjs` L101).
   - Armory Inventory (`inventoryMode`): `hallX = -312`, `footX = 376` (`27.32%`).
8. **Production Asset Namespace & Static Closure:** Store all new production assets exclusively under `assets/derivatives/hero-hall-v5-20261228/` (never delete or overwrite legacy files outside this redesign). Register every path as a static literal in `src/data/*.json` or `src/client/game-icons.js` so `node scripts/asset-dependencies.mjs` reports `missing: []` and `unresolvedTemplates: []`.
9. **Responsive Desktop & Mobile Landscape (`825×375`, `933×424`, `1280×720`, `1376×768`):** All interactive buttons/sockets/tabs/medallions MUST maintain `>=44px` (`>=48px` on `@media (max-height: 500px)`), respect `env(safe-area-inset-*)`, prevent clipping/overflow, and honor both `@media (prefers-reduced-motion: reduce)` and `#app[data-reduced-motion="1"]`.
10. **Non-Hero Systems Untouched:** Do NOT alter `src/core/campaign.js`, `src/core/rules.js`, `src/core/save.js`, `src/core/battle.js`, Home Screen (`#gate`), Kingdom view, Adventure map mechanics, Tactical combat math, or War Defense logic. Preserve Commander Name (`hero-name-input`/`hero-name-save`), `HERO_BANNERS` (`hero-banner:<id>`), `Original spell learning` toggle, and all existing `data-choice` command identifiers.

---

## Review Focus

The five highest-risk failure modes implied by the spec and codebase, each pinned to a specific owning task and test:

1. **Age-0 First-Time Hero Selection Portrait/Body Mismatch (`portraitCard('knight', 0)` returning `null` or falling back to old realistic plates):** Pinned in **Task 2** (`tests/portrait-cards-20261004.test.mjs` & `tests/e2e/multi-age-sync-e2e.test.mjs`) asserting all 8 classes resolve non-null `ancient` portraits and `ancient` V5-style bodies at Age `0` with matching SHA-256 and zero `mock-led-20261016` paths.
2. **Hero Floating, Dais Drift, or State-Machine Collision (`heroDetailTab`):** Pinned in **Task 1, Task 3, & Task 8** (`tests/hero-room-20261011.test.mjs`, `tests/workstream5-polish-20261213.test.mjs`, & Playwright QA in **Task 9**) asserting all 4 Era Halls pin `daisCenter: [688, 582]`, `panelOffsetX: -218`, `inventoryOffsetX: -312`, all 32 hero plates pin `foot = [0.50, 0.931373]` with `0` opaque non-shadow staff pixels below `y = 760`, `drawHeroRoom()` enforces `footX === 688 + hallX` in all 3 modes, and opening `Hero` nav (`heroDetailTab = 'skills', panelOpen = false`) lands on `3C + 4A` Equipment Hall rather than covering it with `6C` Skills.
3. **`src/client/polish.css` Cascade Overriding `src/client/game.css`:** `polish.css` loads AFTER `game.css` and currently hardcodes legacy `#scene-ui.hero`, `#resources`, `.hero-inventory-panel`, `.hero-spell-grid`, and `#app[data-class-choice="1"] #resources { display: none !important; }` rules (plus `round6-repairs-20261222.test.mjs` L354 asserts `.hero-spell-grid .sigil-name line-height >= 1.18`). Pinned in **Tasks 4–8** and **Task 9** (`tests/visual-responsive-20261018.test.mjs`, `tests/round6-repairs-20261222.test.mjs`, + live Playwright screenshots at `1280×720`, `825×375`, and `933×424`).
4. **Disabling Worn-Gear Stickers Breaking Forge Workpieces/Combat Rigs OR Leaking into War Defense:** Pinned in **Task 3** (`tests/worn-gear-render-20261018.test.mjs` & `tests/f10-hero-wearables.test.mjs`) asserting `drawHeroRoom()` AND `paintDefenseEntities()` (`main.js` L9976–9979) emit ZERO `[data-worn-slot]` / `<mask>` / `[data-boot-overlay]` body stickers and `wornMarks()` reports `appearance: 'socket-only'`, while `forgeWeaponPreviewArt(0..7)`, `forgeWeaponPreviewPose(0..7)`, and `drawActor()` articulated combat rigs continue to pass 100%.
5. **Artifacts (`offhand` + `accessory`) & Empty/Overflow Inventory Breaking `4A` Sockets or `5A+` Side-by-Side Comparison:** In `src/core/rules.js` (L8, L149–152), `OFFHAND_ARTIFACTS = ['aegis', 'codex', 'orb', 'banner']` equip into `offhand` while the other 6 artifacts equip into `accessory`, and `selectGearIcon()` returns `null` for all artifacts. Pinned in **Task 6 & Task 7** asserting all 10 `data.ARTIFACTS` resolve clean painted medallion icons via `artifactIconId()`, gear-vs-artifact comparison deltas compute cleanly for both `offhand` and `accessory`, empty inventory renders gracefully, and `>9` carried items scroll without overlapping the Comparison Deck.

---

## Asset & File Map

| Area | Files Created / Modified | Responsibility |
|---|---|---|
| **Era Hero Halls (`4`)** | Create `assets/derivatives/hero-hall-v5-20261228/halls/hall-{ancient,medieval,powder,mech}.webp`, Create `src/data/hero-halls-20261228.json` | 4 era-synced `1376×768` Sovereign Kingdom Overlook paintings with unified Crown-Compass pillar banners and frozen `(688, 582)` dais geometry |
| **32 Heroes + 32 Portraits** | Create `assets/derivatives/hero-hall-v5-20261228/heroes/hero-{class}-{era}.png` (32), `assets/derivatives/hero-hall-v5-20261228/portraits/port-{class}-{era}.webp` (32); Modify `src/data/hero-bodies-20261011.json`, `src/data/hero-kit-eras-20261017.json`, `src/data/portrait-cards.json`, `src/client/portraits.js` | Complete `1B` painted champion roster across all 4 kit eras (`ancient`, `medieval`, `powder`, `mech`) with 1:1 dead-centered portraits and zero legacy realistic art |
| **Carved Stone Skill/Spell & Artifact Icons** | Create `assets/derivatives/hero-hall-v5-20261228/icons/skills/skill-*.webp` (9), `icons/spells/spell-*.webp` (8); Modify `src/client/game-icons.js` | Copy carved-stone WebP medallions from `design-preview/art/{skill,spell}-*.webp` into production `assets/` and statically register them + artifact icon fallback helper |
| **Hero Stage & Grounding Engine** | Modify `src/client/hero-room.js`, `src/client/presentation.js` | `heroHallBackdrop(age)`, dais-grounded `fitBody` at `(688, 582)` / `(376, 582)`, `-312px` inventory hall shift, remove Hero Hall worn-gear body stickers & masks while preserving Forge & `actor.js` |
| **HUD, Screens & Styling** | Modify `src/client/main.js`, `src/client/game.css`, `src/client/polish.css` | Modern live-icon `#resources`, `2A` Selection, `3C+4A` Equipment Pillars, `5A+` Armory Drawer + Side-by-Side Comparison Deck, `6C` Grand 3-Path Skill Tree & Live Spellbook, responsive desktop + mobile landscape |
| **Tests & QA** | Modify hero/portrait/worn/responsive tests listed in Task 9; add multi-age sync tests | Pin new all-ages contract, 100% `asset-dependencies.mjs` closure, `npm test` green, Playwright visual captures across ages `0, 3, 4, 7` & viewports |

---

## Tasks

### Task 1: Produce & Register All 4 Era-Synced Sovereign Kingdom Overlook Halls (`ancient`, `medieval`, `powder`, `mech`)

**Files:**
- Create: `assets/derivatives/hero-hall-v5-20261228/halls/hall-ancient.webp`
- Create: `assets/derivatives/hero-hall-v5-20261228/halls/hall-medieval.webp`
- Create: `assets/derivatives/hero-hall-v5-20261228/halls/hall-powder.webp`
- Create: `assets/derivatives/hero-hall-v5-20261228/halls/hall-mech.webp`
- Create: `src/data/hero-halls-20261228.json`
- Test: `tests/hero-room-20261011.test.mjs`

**Interfaces:**
- Consumes: `docs/plan/references/hero-hall-redesign-20261228/hall_3c_unified_banner.jpg`, `kingdom_banner_canonical.png`, `scripts/unify_hall3c_banners.py`
- Produces: `src/data/hero-halls-20261228.json` with schema:
  ```json
  {
    "version": "hero-halls-v5-20261228",
    "stage": [1376, 768],
    "daisCenter": [688, 582],
    "panelDaisX": 470,
    "panelOffsetX": -218,
    "inventoryDaisX": 376,
    "inventoryOffsetX": -312,
    "eras": {
      "ancient":  { "file": "assets/derivatives/hero-hall-v5-20261228/halls/hall-ancient.webp",  "width": 1376, "height": 768, "sha256": "<hex>", "ages": [0,1,2] },
      "medieval": { "file": "assets/derivatives/hero-hall-v5-20261228/halls/hall-medieval.webp", "width": 1376, "height": 768, "sha256": "<hex>", "ages": [3] },
      "powder":   { "file": "assets/derivatives/hero-hall-v5-20261228/halls/hall-powder.webp",   "width": 1376, "height": 768, "sha256": "<hex>", "ages": [4,5] },
      "mech":     { "file": "assets/derivatives/hero-hall-v5-20261228/halls/hall-mech.webp",     "width": 1376, "height": 768, "sha256": "<hex>", "ages": [6,7] }
    }
  }
  ```

- [ ] **Step 1: Write failing catalog integrity test in `tests/hero-room-20261011.test.mjs`**

Add test `'hero halls catalog covers all four eras with pinned 1376x768 files and frozen dais geometry'` asserting `heroHalls.daisCenter` equals `[688, 582]`, `heroHalls.inventoryOffsetX === -312`, all 4 keys `['ancient', 'medieval', 'powder', 'mech']` exist on disk, match `sha256`, and decode to `1376×768`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/hero-room-20261011.test.mjs`  
Expected: FAIL (`Cannot find module '../src/data/hero-halls-20261228.json'`).

- [ ] **Step 3: Install Medieval Hall verbatim and generate/unify Ancient, Powder, and Mech Era Halls**

1. **Medieval (`hall-medieval.webp`):** Convert `docs/plan/references/hero-hall-redesign-20261228/hall_3c_unified_banner.jpg` directly to `1376×768` WebP (quality 92) with zero artwork edits.
2. **Generate 3 Era Halls (`ancient`, `powder`, `mech`) at `16:9` using `hall_3c_unified_banner.jpg` as exact composition/camera/dais reference** (keeping identical sunlit painted RPG brushwork, exact central circular stone/marble compass floor hub centered at `X = 50.0% (688px), Y = 582px`, 4 flanking stone/metal pillars with hanging Royal Sapphire Blue & Burnished Gold banners, and open center balcony vista):
   - **`ancient` (Ages 0–2 · Stone/Bronze/Iron):** Sunlit carved megalithic sandstone & timber-truss royal sanctuary overlook; wide open colonnade overlooking verdant valley with timber palisade settlement & bronze braziers; circular carved-sandstone & bronze-inlaid compass dais at `(688, 582)`.
   - **`powder` (Ages 4–5 · Gunpowder/Industrial):** Sunlit grand baroque limestone & wrought-iron royal war-gallery overlook; tall arched clerestory windows overlooking star-fortress citadel & early industrial clocktower skyline; polished marble & brass-inlaid compass dais at `(688, 582)`.
   - **`mech` (Ages 6–7 · Modern/Future):** Sunlit monumental neo-classical alabaster, brushed titanium & vaulted-glass sovereign command overlook; panoramic vista overlooking sunlit futuristic silver-spire citadel & emerald valley; inlaid gold-and-slate compass dais at `(688, 582)`.
3. **Banner Unification & Geometry Verification (CLI):** Normalize each generated era hall to `1376×768`, verify the floor compass hub hits `(688, 582)` (crop/shift within `±12px` if needed), and run the portable banner unifier on each era hall (supplying custom `--quads` JSON if an era's 4 pillar banners sit at slightly different coordinates than Medieval):
   ```powershell
   python docs/plan/references/hero-hall-redesign-20261228/scripts/unify_hall3c_banners.py `
     --hall <raw_era_hall> `
     --output assets/derivatives/hero-hall-v5-20261228/halls/hall-<era>.webp `
     --quads <era_banner_quads.json> `
     --verify-out qa/hero-hall-v5/verify_banners_<era>.png
   ```
   Visually inspect all 4 unified halls and zoom sheets before recording exact `sha256` hashes into `src/data/hero-halls-20261228.json`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/hero-room-20261011.test.mjs`  
Expected: Hero halls test PASS.

---

### Task 2: Produce & Wire All 32 Era-Synced `1B` Heroes (`8 × 4`), 32 1:1 Portraits (`8 × 4`), and Carved-Stone Skill/Spell Icons

**Files:**
- Create: `assets/derivatives/hero-hall-v5-20261228/heroes/hero-{class}-{era}.png` (32 RGBA files, `W × 816`)
- Create: `assets/derivatives/hero-hall-v5-20261228/portraits/port-{class}-{era}.webp` (32 files, `320 × 320`)
- Create: `assets/derivatives/hero-hall-v5-20261228/icons/skills/skill-{offense,archery,armorer,wisdom,leadership,luck,tactics,logistics,firstaid}.webp` (9 files copied from `design-preview/art/`)
- Create: `assets/derivatives/hero-hall-v5-20261228/icons/spells/spell-{arrow,bless,haste,cure,slow,bolt,fireball,resurrect}.webp` (8 files copied from `design-preview/art/`)
- Modify: `src/data/hero-bodies-20261011.json`
- Modify: `src/data/hero-kit-eras-20261017.json`
- Modify: `src/data/portrait-cards.json`
- Modify: `src/client/portraits.js`
- Modify: `src/client/game-icons.js`
- Test: `tests/hero-room-20261011.test.mjs`, `tests/portrait-cards-20261004.test.mjs`, `tests/e2e/multi-age-sync-e2e.test.mjs`

**Interfaces:**
- Consumes: `docs/plan/references/hero-hall-redesign-20261228/heroes/hero_*_grounded.png`, `portraits/port_*.jpg`, `kingdom_banner_canonical.png`, `scripts/build_v5_all8_heroes.py`, `design-preview/art/{skill,spell}-*.webp`
- Produces:
  - `portraitCard(classId: string, age: number) -> { file, sha256, width, height, era, minAge: 0 } | null` in `src/client/portraits.js` — resolves `cards.eras[classId][kitEra(age)]` across ALL 8 classes and ALL 8 ages (`0..7`), with backward-compatible `cards.cards[classId]` pointing to `ancient` (`minAge: 0`) so Knight is NEVER `null` in Stone Age!
  - `GAME_UI_ICON_FILES` entries in `src/client/game-icons.js` for `'skill-offense'`..`'skill-firstaid'` (9) and `'spell-arrow'`..`'spell-resurrect'` (8).
  - `hero-kit-eras-20261017.json` (`8 × 4 = 32` grounded V5 `1B` plates, all `height: 816`, `foot: [0.5, 0.931373]`, `staffExtendedBelowBoots: 0`).
  - `hero-bodies-20261011.json` (8 base standing bodies pointing to the approved Medieval V5 `1B` plates with updated `sha256`, `width`, `height: 816`, `foot: [0.5, 0.931373]`, preserving `joints`, `maxVisibleCssPx: 600`, `articulation: 'NOT_APPLICABLE'`, `notRig: true`).

- [ ] **Step 1: Write failing tests for 32 era portraits, 32 era bodies, Knight Age-0 portrait, and carved-stone skill/spell icons**

1. Update `tests/portrait-cards-20261004.test.mjs` to assert:
   - All 8 classes (`knight`, `ranger`, `warlock`, `mage`, `paladin`, `barbarian`, `necromancer`, `healer`) return non-null era-matched portraits across ages `0, 3, 4, 7` (`ancient`, `medieval`, `powder`, `mech`), each file exists under `assets/derivatives/hero-hall-v5-20261228/portraits/`, and its SHA-256 matches `portrait-cards.json`.
   - `portraitCard('knight', 0).era === 'ancient'` (no Stone Age null gap!) and `portraitRejected()['knight-mounted-master']` remains preserved.
2. Add test in `tests/e2e/multi-age-sync-e2e.test.mjs` (`F25.6`) asserting all `8 classes × 4 eras` in `hero-kit-eras-20261017.json` point to `assets/derivatives/hero-hall-v5-20261228/heroes/`, have `height === 816`, `foot[0] === 0.5`, `Math.abs(foot[1] - 0.931373) < 0.001`, and zero `mock-led-20261016` paths.

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/portrait-cards-20261004.test.mjs tests/e2e/multi-age-sync-e2e.test.mjs`  
Expected: FAIL (legacy portrait paths, Knight Age-0 null, old `mock-led-20261016` paths).

- [ ] **Step 3: Install Medieval V5 assets + generate & process Ancient, Powder, and Mech Heroes (`24` new) + copy Skill/Spell icons**

1. **Medieval Era (`8/8` ALREADY DONE):** Copy `docs/plan/references/hero-hall-redesign-20261228/heroes/hero_{c}_grounded.png` → `assets/derivatives/hero-hall-v5-20261228/heroes/hero-{c}-medieval.png` and convert `portraits/port_{c}.jpg` → `assets/derivatives/hero-hall-v5-20261228/portraits/port-{c}-medieval.webp` (`320×320`, quality 90). Do NOT regenerate Medieval!
2. **Generate `ancient` (8), `powder` (8), and `mech` (8) full-body masters on pure `#FFFFFF`** using each class's approved Medieval V5 figure (`heroes/hero_{c}_grounded.png`) as face/character/brushwork reference and `kingdom_banner_canonical.png` as exact Royal Sapphire Blue & Burnished Gold Crown-Compass emblem reference:

| Class | `ancient` (Ages 0–2 · Stone/Bronze/Iron) | `medieval` (Age 3 · LOCKED V5) | `powder` (Ages 4–5 · Gunpowder/Industrial) | `mech` (Ages 6–7 · Modern/Future) |
|---|---|---|---|---|
| **Knight** | Bronze-riveted lamellar cuirass, wool tunic, bronze broadsword, Royal Blue Crown-Compass cape & tabard | Burnished silver-steel & gold plate, Royal Greatsword, Royal Blue Crown-Compass cape & surcoat | Steel cavalry cuirass over navy-gold officer coat, brass-hilted greatsaber, Crown-Compass cape & tabard | Bare-headed titanium-silver & gold sovereign combat armor, energy-edged royal greatsword, Crown-Compass cape & chest crest |
| **Ranger** | Emerald-moss hunter cloak, stitched hide brigandine, bone-arrow quiver, sinew recurve bow, Crown-Compass sash | Forest-emerald hooded cloak, leather brigandine, quiver, recurve yew longbow, Crown-Compass tabard | Forest-emerald frontier greatcoat, bandolier & powder horn, rifled hunter musket, Crown-Compass field tabard | Forest-emerald stealth cloak over carbon-leather recon armor, optic quiver, compound plasma-recurve bow, Crown-Compass tabard |
| **Warlock** | Dark obsidian shamanic robes, carved rune tablets, gnarled bronze & amethyst occult staff, Crown-Compass stole | Charcoal & plum occult robes, chained grimoire, obsidian & brass amethyst staff, Crown-Compass stole | Charcoal & plum Victorian-gothic high-collar tailcoat, chained grimoire, brass amethyst lantern-staff, Crown-Compass stole | Obsidian & plum cyber-occult coat, chained rune-datapad grimoire, dark-alloy & brass amethyst resonance staff, Crown-Compass stole |
| **Mage** | Cream & lapis-azure ancient scholar robes, papyrus scrolls, bronze sunburst sapphire staff, Crown-Compass stole | Ivory & celestial-azure robes, scrolls, golden astrolabe sapphire staff, Crown-Compass tabard | Ivory & celestial-blue alchemical greatcoat, brass astrolabe & blueprints, brass orrery sapphire staff, Crown-Compass tabard | Ivory-ceramic & azure tech-arcanist coat, gold telemetry rings, golden-astrolabe sapphire plasma staff, Crown-Compass tabard |
| **Paladin** | Ivory linen & hammered bronze-gold templar breastplate, sun reliquary, gilded bronze war-mace & Crown-Compass shield | Ivory-gold enameled templar plate, reliquary, gilded warhammer & Crown-Compass kite shield | Ivory-enamel & brass baroque templar cuirass over white coat, gilded warhammer & Crown-Compass kite shield | Ivory-composite & gold-filigree exo-templar armor, glowing gold-core kinetic warhammer & energy-rimmed Crown-Compass kite shield |
| **Barbarian** | Shaggy wolf-pelt mantle, bone & bronze war harness, fur kilt, flint/bronze bearded battleaxe, Crown-Compass waist war-banner | Wolf-fur pelt mantle, studded leather harness, tartan kilt, two-handed bearded battleaxe, Crown-Compass waist war-banner | Wolf-fur mantle over riveted leather frontier coat, crossed iron harness, forged steel bearded battleaxe, Crown-Compass war-banner | Wolf-fur mantle over matte gunmetal vanguard harness & highland battle-kilt, titanium-plasma bearded battleaxe, Crown-Compass war-banner |
| **Necromancer** | Bare-headed pale mystic, tattered charcoal linen cloak, skull clasps, carved-bone & jade soul-crystal staff (level with soles), Crown-Compass tabard | Bare-headed pale dark sorcerer, tattered ash-charcoal cloak, skull clasps, bone & jade staff (level with soles), Crown-Compass tabard | Bare-headed pale gothic occultist, tattered ash-black high-collar greatcoat, silver skull clasps, wrought-iron & bone jade staff, Crown-Compass tabard | Bare-headed pale techno-necromancer, tattered dark-charcoal composite cloak, metallic skull clasps, obsidian-bone & jade conduit staff, Crown-Compass tabard |
| **Healer** | Cream raw-linen tunic, sage herbalist shawl, herb phials & woven satchel, oak & gold-leaf emerald botanical staff (level with soles), Crown-Compass tabard | Cream linen sanctuary vestments, sage cloak, glass vials & apothecary satchel, golden botanical sun-wreath staff (level with soles), Crown-Compass tabard | Cream & sage field-sanctuary surgeon coat, brass buttons, glass vials & field medic satchel, brass botanical sun-wreath staff, Crown-Compass tabard | Cream-white & sage bio-sanctuary warden coat, luminous emerald-vial bandolier & stasis satchel, gilded botanical emerald-orb staff, Crown-Compass tabard |

3. **Process each generated era (`ancient`, `powder`, `mech`) via the portable CLI pipeline:**
   ```powershell
   python docs/plan/references/hero-hall-redesign-20261228/scripts/build_v5_all8_heroes.py `
     --input-dir <raw_era_dir> `
     --output-dir assets/derivatives/hero-hall-v5-20261228 `
     --era <ancient|powder|mech> `
     --hall assets/derivatives/hero-hall-v5-20261228/halls/hall-<era>.webp `
     --verify-dir qa/hero-hall-v5 `
     --manifest qa/hero-hall-v5/manifest-<era>.json
   ```
   - Confirm `propPixelsBelowBoots === 0` for all 8 heroes in the printed report & manifest (if any staff extends below boots, trim/regenerate before proceeding).
   - Visually audit `qa/hero-hall-v5/verify_<era>_all8_on_hall.jpg` and `verify_<era>_all8_portraits.jpg` (adjust `--overrides` JSON if any portrait needs a slight `cx`/`cy`/`bh`/`trim` nudge).
4. **Copy Carved-Stone Skill & Spell Medallions:** Copy the 9 `design-preview/art/skill-*.webp` and 8 `design-preview/art/spell-*.webp` into `assets/derivatives/hero-hall-v5-20261228/icons/{skills,spells}/` and register all 17 static literal strings in `GAME_UI_ICON_FILES` inside `src/client/game-icons.js`.
5. **Update Catalogs & `src/client/portraits.js`:**
   - Update `src/data/hero-bodies-20261011.json` (8 base rows pointing to `hero-{class}-medieval.png`) preserving required schema fields (`cropROI: [0, 0, width, height]`, `cropROIConvention: "half-open-xyxy"`, `articulation: "NOT_APPLICABLE"`, `notRig: true`, `maxVisibleCssPx: 600`, `foot: [0.5, 0.931373]`, `healer.status: "COMPLETE_BODY_CANDIDATE"`, `healer.assembly.method: "complete-body-extraction"`, `matteRepair.staffExtendedBelowBoots: 0`).
   - Update `src/data/hero-kit-eras-20261017.json` (`8 × 4 = 32` rows) from the emitted manifests (`file`, `sha256`, `bytes`, `width`, `height: 816`, `foot: [0.5, 0.931373]`).
   - Update `src/data/portrait-cards.json` with `eras[classId][era]` (`32` rows) plus `cards[classId]` (`ancient`, `minAge: 0` for all 8 classes including Knight; preserve `rejected['knight-mounted-master']`) and update `portraitCard(classId, age)` in `src/client/portraits.js` to return `cards.eras?.[classId]?.[kitEra(age)] || cards.cards?.[classId] || null`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/portrait-cards-20261004.test.mjs tests/e2e/multi-age-sync-e2e.test.mjs`  
Expected: PASS.

---

### Task 3: Refactor `src/client/hero-room.js` & `src/client/presentation.js` — Era-Synced Hall `3C`, Compass Dais Grounding, and Zero Worn-Gear Body Stickers

**Files:**
- Modify: `src/client/hero-room.js` (lines 1–698)
- Modify: `src/client/presentation.js` (lines 20–50)
- Modify: `src/client/main.js` (line 79 `CHAMBER_BACKDROPS.armory` and lines 9976–9979 `paintDefenseEntities()` worn-gear sticker call)
- Test: `tests/hero-room-20261011.test.mjs`, `tests/worn-gear-render-20261018.test.mjs`, `tests/f10-hero-wearables.test.mjs`, `tests/four-repairs-20261017.test.mjs`, `tests/round4-closure-20261221.test.mjs`, `tests/visual-placement-20261004.test.mjs`, `tests/visual-shell-20261005.test.mjs`

**Interfaces:**
- Consumes: `src/data/hero-halls-20261228.json`, `heroBody(classId, age)`, `kitEra(age)`
- Produces:
  - `heroHallBackdrop(age: number) -> { era, file, width: 1376, height: 768, daisCenter: [688, 582], panelOffsetX: -218, inventoryOffsetX: -312 }`
  - `drawHeroRoom(world, element, ctx)` — computes `hallX = ctx.inventoryMode ? heroHalls.inventoryOffsetX : (ctx.panelOpen ? heroHalls.panelOffsetX : 0)` and `footX = heroHalls.daisCenter[0] + hallX` (`376`, `470`, or `688` — ALWAYS dead-center on the shifted golden compass dais!), renders `heroHallBackdrop(state.age)` at `(hallX, 0, 1376, 768)`, updates `stage.figure.x = footX` (preserving `openLayout.figure.x < closedLayout.figure.x` for `workstream5-polish-20261213.test.mjs` L101), places the clean grounded V5 `1B` figure at `(footX, 582)` (`height = 472`, respecting `maxVisibleCssPx: 600`), emits ZERO `<g data-worn-slot>` / `<mask>` / `<image data-boot-overlay>` overlays, and preserves `data-actor`, `data-body`, `data-body-sha256`, `data-depicted-kit`, `data-kit-match="1"`, and `data-hall-era={era}`.
  - `wornMarks(state)` — returns all 6 slots with `worn: Boolean(item)`, `id`, `bonus`, `socketIcon`, `iconId`, `appearance: item ? 'socket-only' : 'empty'`, `appearanceFile: ''`, `anchor: null`.
  - **Preserved exports for non-Hero-Hall consumers:** Keep `forgeWeaponPreviewArt(age)`, `forgeWeaponPreviewPose(age)`, `wornWeaponArt(item, classId)`, `wornGearArt(item, classId)`, `wornPayload(state)`, `selectGearIcon(icons, slot, item)`, and `bodyJoints(body, classId)` intact so Forge and `actor.js` never regress.

- [ ] **Step 1: Update Hero Hall rendering tests to pin the new owner-approved contract**

1. Update `tests/f10-hero-wearables.test.mjs`, `tests/worn-gear-render-20261018.test.mjs`, `tests/four-repairs-20261017.test.mjs` (Hero Room equip test), and `tests/round4-closure-20261221.test.mjs` (Hero Room ground anchor test) so that:
   - Hero Hall `drawHeroRoom()` asserts `data-hall-era === kitEra(age)`, `image[data-hall-backdrop]` points to `heroHallBackdrop(age).file` (`x = 0` normal, `x = -312` in `inventoryMode`), figure sole lands within `1px` of `(688, 582)` normal / `(376, 582)` inventory, ZERO `<mask>` elements and ZERO `[data-worn-slot]` body sticker overlays exist inside the Hero Hall SVG, and `wornMarks(state)` marks equipped items as `worn: true, appearance: 'socket-only'` with preserved `socketIcon`.
   - Keep `forgeWeaponPreviewArt(0..7)`, `forgeWeaponPreviewPose(0..7)`, and `drawActor()` articulated combat-rig tests 100% passing and unmodified!

- [ ] **Step 2: Run tests to verify the new Hero Hall assertions fail before refactoring**

Run: `node --test tests/hero-room-20261011.test.mjs tests/f10-hero-wearables.test.mjs tests/worn-gear-render-20261018.test.mjs`  
Expected: FAIL (`heroHallBackdrop` not exported, `chamber-armory.png` still drawn, worn overlays/masks still emitted).

- [ ] **Step 3: Implement `heroHallBackdrop(age)`, dais alignment, and clean no-sticker `drawHeroRoom()` in `src/client/hero-room.js` & `src/client/presentation.js`**

- In `src/client/presentation.js`: update `heroStage()` so `figure` is `{ x: 688, y: 582 }`, `ground` is `{ x1: 40, y: 582, x2: 1336 }`, and `card` is `{ x: 448, y: 98, width: 480, height: 484 }` (strictly satisfies `visual-placement-20261004.test.mjs` `card.y >= 40`, `cardInsideStage === true`, and `visual-shell-20261005.test.mjs` `figure.x < card.x + card.width`).
- In `src/client/hero-room.js`:
  - Import `heroHalls` from `../data/hero-halls-20261228.json`.
  - Export `heroHallBackdrop(age)` returning `{ era, ...heroHalls.eras[era], daisCenter: heroHalls.daisCenter, panelOffsetX: heroHalls.panelOffsetX, inventoryOffsetX: heroHalls.inventoryOffsetX }`.
  - Compute `hallX = ctx.inventoryMode ? heroHalls.inventoryOffsetX : (ctx.panelOpen ? heroHalls.panelOffsetX : 0)` and `footX = heroHalls.daisCenter[0] + hallX` (`376`, `470`, or `688`); set `stage.figure.x = footX`.
  - Replace `paintBackdrop()` to draw a deep obsidian outer bleed rect plus `<image href={hall.file} x={hallX} y={0} width={1376} height={768} preserveAspectRatio="xMidYMid slice" data-hall-backdrop={hall.era} />` plus a subtle ambient spotlight gradient — NO hardcoded `chamber-armory.png`, NO garish yellow SVG ring hiding the painted marble compass!
  - In `drawHeroRoom()`:
    - Fit `body = heroBody(classId, state.age)` with `fitBody(body, footX, heroHalls.daisCenter[1], 472, ctx.cssScale)`.
    - Render ONLY the clean grounded `<image href={body.file} ... />` inside `<g data-actor={classId} data-hall-era={hall.era} data-presentation="standing-body" ...>` — **do NOT call `paintEquippedSockets()` and do NOT apply `weaponMask`/`offhandMask`/`bootMask`/`weaponReplacedFile`!**
  - In `wornMarks(state)`: set `appearance: item ? 'socket-only' : 'empty'`, `appearanceFile: ''`, `anchor: null`, keeping `worn`, `id`, `bonus`, `socketIcon`, `iconId` accurate.
  - Keep `heroKitCaption(state)` reporting truthful socket-only copy (`Standing plate is the ${era} kit. Equipped ... remain represented in their slots.`).
- In `src/client/main.js`:
  - Remove the `paintWornSlots(figure, element, wornPayload(state), spriteBox, ...)` call at **lines 9976–9979** inside `paintDefenseEntities()` so the deployed 50px era-synced `1B` War Defense hero also stays clean with zero pasted gear stickers!
  - Route or clean up `CHAMBER_BACKDROPS.armory` (line 79) so `chamber-armory.png` is no longer pulled by Hero/Armory views.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/hero-room-20261011.test.mjs tests/f10-hero-wearables.test.mjs tests/worn-gear-render-20261018.test.mjs tests/round4-closure-20261221.test.mjs`  
Expected: PASS.

---

### Task 4: Upgrade Modern Live-Icon Resource Bar Across Hero & Campaign Views

**Files:**
- Modify: `src/client/main.js` (lines 1025–1070, `paintResources()`)
- Modify: `src/client/game.css` (lines 100–150, 1730–1740)
- Modify: `src/client/polish.css` (lines 58–80, 2100–2115)
- Test: `tests/resource-rounding.test.mjs`, `tests/four-repairs-20261017.test.mjs`, `tests/visual-responsive-20261018.test.mjs`

**Interfaces:**
- Consumes: `selection.delivery['resource-' + k]` (`assets/delivery/stone-starter-20261003/derivatives/v4-ui/resource-{food,wood,stone,gold}.png`), `resourceChipLabel(name, value)`
- Produces: Polished obsidian-gold capsule `#resources .resource-chip` badges visible across Hero Selection (`2A`), Hero Hall (`3C+4A`), Inventory (`5A+`), Skills/Spells (`6C`), Kingdom, and Adventure (hidden on `home`, `campaignMapSelect`, `tactical`).

- [ ] **Step 1: Write/update header resource assertion in `tests/visual-responsive-20261018.test.mjs`**

Assert `#resources .resource-chip` renders painted `img` icons (`20–24px`), dark obsidian-gold capsule styling, tabular numerals, accessible `title`/`aria-label`, and stays visible during Hero Selection (`data-class-choice="1"`) without overlapping `#status`, Menu, or Save at `825px` and `1280px`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/visual-responsive-20261018.test.mjs`  
Expected: FAIL (`polish.css` line 2104 currently hides `#resources` when `data-class-choice="1"`).

- [ ] **Step 3: Style modern V5 resource capsules in `src/client/game.css`, `src/client/polish.css`, and `src/client/main.js`**

- Match V5 Master Studio's header resource capsules: `background: linear-gradient(180deg, rgba(19, 25, 38, 0.92), rgba(9, 13, 22, 0.96))`, `border: 1px solid rgba(224, 186, 104, 0.36)`, `border-radius: 999px`, `padding: 0 11px 0 6px`, `height: 32px` (`28px` compact mobile landscape), painted icon `22×22px` (`18×18px` compact) with `filter: drop-shadow(0 1px 3px rgba(0,0,0,0.8))`, bold tabular white-gold `.amount`, and accessible full-integer tooltip + `aria-label` via `resourceChipLabel`.
- Remove `#app[data-class-choice="1"] #resources` from the `display: none !important;` selector in `src/client/polish.css` (line 2104), keeping `#nav`, `#status`, and `#save` hidden during first-time class selection if desired (and update the matching regex in `tests/visual-responsive-20261018.test.mjs` **line 458**), so the top HUD matches approved V5 `2A` cleanly.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/resource-rounding.test.mjs tests/four-repairs-20261017.test.mjs tests/visual-responsive-20261018.test.mjs`  
Expected: PASS.

---

### Task 5: Implement `2A` Royal Crest Roster — First-Time Hero Selection

**Files:**
- Modify: `src/client/main.js` (`mountHeroChrome()` lines 6025–6120, `hero()` lines 6350–6380)
- Modify: `src/client/game.css` (Hero class choice rules)
- Modify: `src/client/polish.css` (Remove/replace conflicting legacy `#scene-ui.hero[data-class-choice="true"]` rules)
- Reference: `docs/plan/references/hero-hall-redesign-20261228/screens/v5-02a-selection-knight.png` through `v5-02e-selection-healer.png` and `hero-hall-v5-master-studio.html`

**Interfaces:**
- Consumes: `portraitCard(id, state.age)`, `heroBody(classId, state.age)`, `data.CLASSES`, `data.SPELLS`, `data.AGES[state.age]`, `gameIconElement('spell-' + cls.spell)`
- Produces: Full `2A` Royal Crest Roster DOM inside `#scene-ui.hero[data-class-choice="true"]` preserving `data-choice="scene-class:<id>"`, `data-choice="scene-enter-valley"`, and `data-choice="scene-original-spell-learning"`.

- [ ] **Step 1: Write failing structural test for `2A` Hero Selection in `tests/workstream5-polish-20261213.test.mjs`**

Assert `mountHeroChrome()` renders:
- Full-length centered heading `Choose Your Hero` (`.hero-roster-heading`) containing ZERO `"8 unified"` copy.
- 2×4 grid of circular `.portrait-choice` buttons strictly bounded inside `.equipment-left.portraits` (`box-sizing: border-box`, `border-radius: 50%`, uniform obsidian-stone ring, zero neon background glow).
- Right codex card (`.class-preview-card`) displaying canonical `ATK / DEF / PWR / KNO` tiles, growth percentages, carved-stone specialty spell medallion (`spell-<id>`), age-synced starting army preview, `Original spell learning` toggle, and chamfered gold CTA (`scene-enter-valley`).

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/workstream5-polish-20261213.test.mjs`  
Expected: FAIL.

- [ ] **Step 3: Implement `2A` Royal Crest Roster in `src/client/main.js`, `game.css`, and `polish.css`**

- **Left Panel (`2A` Roster Card, width `clamp(250px, 24vw, 316px)` desktop, compact `210px` at `<=500px` height):**
  - Header bar spanning 100% of card width: gold serif `CHOOSE YOUR HERO` (`font-variant: small-caps; letter-spacing: 0.14em; text-align: center;`).
  - 2-column × 4-row grid (`grid-template-columns: repeat(2, minmax(0, 1fr))`) of circular carved-stone portrait buttons (`aspect-ratio: 1`, `border-radius: 50%`, `overflow: hidden`, `background: radial-gradient(circle at 50% 35%, #232b3c, #0f141f)`, `border: 2px solid rgba(212, 175, 98, 0.42)`), displaying `portraitCard(id, state.age).file` dead-centered (`object-fit: cover; object-position: center 18%`). Active class (`[data-current="1"]`) gets a crisp `#f6ca64` border + subtle warm gold ring (`box-shadow: 0 0 0 2px rgba(246,202,100,0.45), 0 0 14px rgba(246,202,100,0.28)`). Class title sits cleanly centered underneath each medallion inside the card bounds.
- **Center Stage:** Full-body grounded era hero standing dead-center on Hall `3C`'s compass dais (`688, 582`) + compact grounded obsidian nameplate below dais (`{Class} · {Archetype}` + subtle era pill e.g. `Stone Age · Ancient Kit`).
- **Right Panel (`.class-preview-card`, width `clamp(270px, 26vw, 336px)`):**
  - Class crest header + concise archetype description (`cls.d`).
  - 4-column metallic stat chips (`ATK`, `DEF`, `PWR`, `KNO`) + growth percentage row (`35% / 35% / 15% / 15%`).
  - Specialty Spell box with carved-stone medallion (`gameIconElement('spell-' + cls.spell)`), spell name, level/mana cost, and effect description.
  - Starting Army box (automatically synchronized to `state.army` at `state.age`, e.g., `12 Clubmen · 8 Slingers` in Stone Age, `12 Man-at-Arms · 8 Longbowmen` in Medieval Age).
  - Compact `Original spell learning` toggle pill + prominent chamfered gold primary CTA (`Begin Campaign` / `Enter the Valley`, `data-choice="scene-enter-valley"`, `min-height: 48px`).
- Suppress redundant duplicate `#panel` overlay while `classOpen` is active unless explicitly opened, so the right-hand Class Codex card is unobstructed on desktop and mobile landscape.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/workstream5-polish-20261213.test.mjs`  
Expected: PASS.

---

### Task 6: Implement `3C + 4A` Hero Hall & Ornate Flanking Equipment Pillars

**Files:**
- Modify: `src/client/main.js` (`heroSlotButton()` lines 5973–6020, `mountHeroChrome()` lines 6125–6170, `hero()` lines 6320–6355)
- Modify: `src/client/game.css` & `src/client/polish.css` (Hero slot pillars, rarity borders, bottom nameplate & mode switcher)
- Reference: `docs/plan/references/hero-hall-redesign-20261228/screens/v5-03-hall-3c-equip-4a.png` and `hero-hall-v5-master-studio.html`

**Interfaces:**
- Consumes: `selectGearIcon(gearIcons.icons, slot, item)`, `GAME_UI_ICON_FILES['slot-' + slot]`, `data.QUAL`, `data.ARTIFACTS`, `OFFHAND_ARTIFACTS` (`['aegis', 'codex', 'orb', 'banner']` equip in `offhand`; remaining 6 equip in `accessory` per `src/core/rules.js` L8, L149–152), `heroStats(state, data)`
- Produces:
  - **Hero Mode State Machine (CRITICAL — preserves `let heroDetailTab = 'skills'` compatibility across all entry points):**
    1. `classOpen === true` → **`2A` Hero Selection**
    2. `!classOpen && heroDetailTab === 'inventory'` → **`5A+` Armory Inventory** (`#panel` closed)
    3. `!classOpen && !selectedHeroSlot && panelOpen && (heroDetailTab === 'skills' || heroDetailTab === 'spells')` → **`6C` Grand 3-Path Skill Tree & Live 8-Spell Grimoire** (clicking `Equipment` / `Back` / `Escape` calls `setPanel(false); render()` to return immediately to `3C + 4A`!)
    4. `!classOpen && (!panelOpen || selectedHeroSlot)` → **`3C + 4A` Hero Hall & Ornate Flanking Equipment Pillars** (default view when clicking `Hero` nav with `setPanel(false)`!)
  - `artifactIconId(artifactId: string) -> string` mapping all 10 `data.ARTIFACTS` deterministically to registered painted medallions in `GAME_UI_ICON_FILES`:
    - `wolfamulet` → `'skill-leadership'`, `bloodstone` → `'skill-offense'`, `aegis` → `'skill-armorer'`, `codex` → `'skill-wisdom'`, `orb` → `'spell-bolt'`, `clover` → `'skill-luck'`, `lens` → `'skill-archery'`, `vitality` → `'skill-firstaid'`, `swiftboots` → `'skill-logistics'`, `banner` → `'brand-crest'`.
  - 6 ornate flanking sockets (`left: helm, weapon, offhand`; `right: armor, boots, accessory`) with `data-rarity="empty|0|1|2|3|artifact"`, `data-hero-slot="<slot>"`, `data-worn="0|1"`, visible age-matched gear art or artifact medallion, quality/age pill, and persistent readable item title + stat badge.

- [ ] **Step 1: Write failing test for `4A` Flanking Pillars, Rarity Attributes, and Artifact Icon Resolution**

Add test in `tests/interaction-completion-20261012.test.mjs` verifying `heroSlotButton` emits `data-rarity` (`empty`, `0..3`, `artifact`), renders age-matched gear art for ages `0..7`, renders a non-empty painted icon for every one of the 10 `data.ARTIFACTS`, and renders visible `.hero-slot-label` without hiding it solely on hover.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/interaction-completion-20261012.test.mjs`  
Expected: FAIL.

- [ ] **Step 3: Implement `3C + 4A` Flanking Equipment Pillars & Bottom Hero Dock**

- Style left/right columns (`.equipment-left`, `.equipment-right`) as balanced ornate obsidian-and-gold socket pillars flanking the centered Hero Hall dais (hero unobstructed at `50.0% X`, `Y = 582px`).
- Each `button[data-hero-slot]` (`88×88px` desktop, `54×54px` compact mobile landscape — `>=48px` guaranteed!):
  - Dark sculpted obsidian frame with gilded corner accents (`::before`/`::after`) and live rarity border glow:
    - `data-rarity="empty"`: subtle carved-stone border `rgba(189,166,116,0.34)` + `slot-{slot}.webp` + subtle `+` badge.
    - `data-rarity="0"` (`Crude`): `#9aa4b2` slate-bronze glow.
    - `data-rarity="1"` (`Fine`): `#45c97a` emerald glow.
    - `data-rarity="2"` (`Master`): `#60a5fa` / `#a78bfa` arcane sapphire-violet glow.
    - `data-rarity="3"` (`Relic`) & `data-rarity="artifact"`: `#f5c452` radiant forged-gold glow.
  - Display real painted age-synced gear icon (`selectGearIcon`) OR painted artifact medallion (`artifactIconId(item.artifactId)`), compact top-right age/quality pill (e.g. `Relic` / `Iron`), and crisp dark-pill item name + primary stat readout underneath (always readable on touchscreens without requiring mouse hover; remove legacy `polish.css` line 748 `display: none`!).
- Upgrade bottom hero floor bar (`.copy`) into V5's sleek centered obsidian nameplate: `{Hero Name} · {Class} · Lv {level} · {Age Name}`, `ATK / DEF / PWR / KNO` badges, `Mana`, `Moves`, full `XP` progress bar, and clean bottom mode-switcher pills (`Equipment`, `Armory Inventory`, `Skills & Spells`) with `min-height: 44px` (`48px` compact).

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/interaction-completion-20261012.test.mjs`  
Expected: PASS.

---

### Task 7: Implement `5A+` Armory Drawer + Compact 6-Slot Left Rail + Live Visual Side-by-Side Comparison Deck

**Files:**
- Modify: `src/client/main.js` (`buildHeroInventoryPanel()`, `appendHeroInventoryDetails()`, `statProjection()` lines 6215–6320)
- Modify: `src/client/game.css` & `src/client/polish.css` (Replace legacy `.hero-inventory-slots` / `.hero-inventory-panel` / `.hero-inventory-detail` layout rules in `polish.css` lines 2445–2540)
- Reference: `docs/plan/references/hero-hall-redesign-20261228/screens/v5-04-inv-5a-plus-compare.png` and `hero-hall-v5-master-studio.html`

**Interfaces:**
- Consumes: `heroStats(state, data)`, `gearBonus(item)`, `data.ARTIFACTS`, `selectGearIcon`, `artifactIconId`, `drawHeroRoom(..., { inventoryMode: true })` (dais centered at `X = 376px / 27.32%`)
- Produces:
  - `computeComparisonDeltas(state, data, bagItem) -> Array<{ key, label, before, after, delta }>` (pure helper comparing currently worn item in `bagItem.slot` vs `bagItem` across `atk`, `def`, `pow`, `kno`, `move`, `morale`, `luck`, `shootBon`, `hpBon`, `spdBon` — seamlessly handling gear-vs-gear, gear-vs-artifact, and artifact-vs-artifact swaps in both `offhand` and `accessory` slots!).
  - V5 `5A+` 3-zone Armory screen:
    1. Left vertical compact 6-slot equipment rail (`left: 16px`, 6 rarity-bordered sockets, click to inspect/filter/unequip).
    2. Open Hero Stage (`X ≈ 12%..43%`, hero grounded dead-center on shifted Era Hall dais at `27.32% X` with zero overlap).
    3. Right Armory Drawer (`right: 16px`, width `min(620px, 52vw)` desktop):
       - Header (`ui-bag.webp` + `Armory Inventory` + item count + slot filter tabs `All / Helm / Weapon / Offhand / Armor / Boots / Accessory` + `Skills` / `Back` actions).
       - Real-art 3-column scrollable Bag Grid (age-synced gear icons, rarity glow, age badge, concise bonus chip, active selected ring).
       - **Live Visual Side-by-Side Comparison Deck (`.hero-compare-deck`):** 3 columns — `Currently Equipped` card | `Stat Impact` numeric delta bridge (`+N` green / `-N` crimson / `= 0` neutral) | `Selected in Bag` card — plus 1-click `Equip` (`ui-equip.webp`), `Unequip` (`ui-unequip.webp`), and `Compare in Forge` (`ui-forge.webp`) buttons.

- [ ] **Step 1: Write failing unit & DOM tests for `computeComparisonDeltas` and `5A+` Side-by-Side Comparison**

Add tests in `tests/interaction-completion-20261012.test.mjs` covering:
- Upgrade item produces positive green delta (`delta > 0`), downgrade produces negative crimson delta (`delta < 0`), identical item produces empty/neutral delta.
- Empty target slot compares against `Empty` cleanly (full item bonuses shown as `+N`).
- Empty carried bag renders graceful empty state without throwing.
- Carrying `>9` items (including mixed ages `0..7` and an `artifact`) renders all items cleanly in the scrollable bag grid with valid icons.

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/interaction-completion-20261012.test.mjs`  
Expected: FAIL.

- [ ] **Step 3: Implement `5A+` Armory Drawer & Side-by-Side Comparison Deck in `src/client/main.js`, `game.css`, and `polish.css`**

- Keep the open left-center stage crystal clear over the shifted Era Hall dais (`X = 376px`), keeping the right Armory Drawer strictly right of `46%` viewport width on desktop (`1280×720` / `1376×768`) and compact scrollable on `825×375`.
- Keep all existing `data-choice` attributes (`hero-inventory:<id>`, `hero-inventory-equip:<id>`, `hero-inventory-unequip:<slot>`, `hero-inventory-compare:<id>`, `hero-inventory-back`, `hero-inventory-skills`, `hero-inventory-spells`) intact.
- Remove conflicting legacy bottom-docked `.hero-inventory-panel { left: 9.5%; bottom: 24px; }` CSS from `src/client/polish.css` so the right-side V5 Armory Drawer renders cleanly.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/interaction-completion-20261012.test.mjs`  
Expected: PASS.

---

### Task 8: Implement `6C` Grand 3-Path Skill Tree & Live 8-Spell Grimoire

**Files:**
- Modify: `src/client/main.js` (`hero()` lines 6400–6545, `mountHeroChrome()`, `paintHero()`)
- Modify: `src/client/game.css` & `src/client/polish.css` (Replace legacy cramped `#choices .hero-sigil-grid` / `.hero-spell-grid` layout in `polish.css` lines 1460–1510 & 1885–1895 with `6C` Grand 3-Path Skill Tree + Live Spellbook)
- Reference: `docs/plan/references/hero-hall-redesign-20261228/screens/v5-05-skills-6c-final.png` and `hero-hall-v5-master-studio.html`

**Interfaces:**
- Consumes: `data.SKILLS` (9), `data.SPELLS` (8), `GAME_UI_ICON_FILES['skill-' + id]`, `GAME_UI_ICON_FILES['spell-' + id]`, `spellEffect(id, stats.pow)`, `manaMax(state, data)`, `HERO_BANNERS`, `state.hero.offers`, `state.hero.points`
- Produces: Full `6C` Grand 3-Path Skill Tree & Live Spellbook overlay activated when `!classOpen && !selectedHeroSlot && panelOpen && (heroDetailTab === 'skills' || heroDetailTab === 'spells')` over dimmed Era Hall `3C` (preserving `hero-spellbook-context` adventure terrain when `heroDetailTab === 'spells'` is opened from Adventure), keeping all existing `data-choice` hooks (`skill:<id>`, `decline-skill`, `spend:<stat>`, `spell:<id>`, `hero-learn-spell`, `hero-name-input`, `hero-name-save`, `hero-banner:<id>`, `hero-tab:skills|spells|inventory`) and keeping `.hero-spell-grid button.sigil .sigil-name` `line-height >= 1.18` (required by `tests/round6-repairs-20261222.test.mjs` L354!).

- [ ] **Step 1: Write failing structural test for `6C` 3-Path Grouping, Carved-Stone Icons, and Live Spell Unlocking**

Add tests in `tests/workstream5-polish-20261213.test.mjs` verifying:
- All 9 skills render in 3 named paths: `Warfare Mastery` (`offense`, `archery`, `armorer`), `Command & Mobility` (`leadership`, `tactics`, `logistics`), and `Arcane & Fortune` (`wisdom`, `luck`, `firstaid`), using `assets/derivatives/hero-hall-v5-20261228/icons/skills/skill-*.webp` with 3-pip rank indicators and inline effect readouts.
- All 8 spells render with `assets/derivatives/hero-hall-v5-20261228/icons/spells/spell-*.webp`, live mana cost, scaled `spellEffect()`, and live Wisdom tier unlock state (`WIS 1/2/3`, `UNLEARNED`, `LOW MP`, `AVAILABLE`).
- Commander Name input/save and `HERO_BANNERS` buttons remain accessible without error.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/workstream5-polish-20261213.test.mjs`  
Expected: FAIL.

- [ ] **Step 3: Implement `6C` Grand 3-Path Skill Tree & Live Spellbook**

- Over a subtly dimmed Era Hall `3C` backdrop (`rgba(8, 12, 20, 0.72)` + `backdrop-filter: blur(6px)`), render the unified V5 `6C` Grimoire & Mastery Codex workspace:
  - **Top Mastery Ribbon:** Hero portrait (`portraitCard(classId, state.age)`), `{Hero Name} · {Class} · Lv {level} · {Age Name}`, `XP` meter, live `ATK / DEF / PWR / KNO` pills with inline `+1` upgrade buttons whenever `state.hero.points > 0` (`data-choice="spend:<stat>"`), live `Mana X/Y`, `Wisdom Tier`, and quick `Equipment` / `Armory Inventory` / `Back` tabs.
  - **Left/Main Pane — Grand 3-Path Skill Tree:** 3 horizontal stone-and-gold track rows (`Warfare Mastery`, `Command & Mobility`, `Arcane & Fortune`), each displaying its 3 carved-stone skill medallions (`skill-*.webp`), 3 visual rank pips (`0/3`..`3/3`), active live bonus copy (including Leadership's exact `4.2% per morale point, capped at 12.6%`), and golden pulsing **`OFFER` · `LEARN`** button + **`Decline Offer`** action whenever a skill offer is active.
  - **Right/Companion Pane — Live 8-Spell Grimoire:** 2×4 (desktop) / 4×2 (compact) grid of carved-stone spell medallions (`spell-*.webp`), tier tag (`T1`–`T4`), mana badge, live scaled `spellEffect(id, stats.pow)`, live unlock state (`AVAILABLE` / `LOW MP` / `UNLEARNED` / `WIS 1..3`), interactive detail readout banner (`.spellbook-heading`), and `Learn Spell (200g)` button when `state.originalSpellLearning === true` at town.
  - **Compact Collapsible Footer — Commander Identity:** Preserves Commander Name (`hero-name-input`, `hero-name-save`) and `HERO_BANNERS` selector cleanly without cluttering the skill tree.
  - Keep `heroDetailTab === 'skills'` and `'spells'` tab triggers smoothly focusing/highlighting their respective sections (and scrolling cleanly on `825×375` mobile landscape).

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/workstream5-polish-20261213.test.mjs`  
Expected: PASS.

---

### Task 9: Responsive Polish, Full Test Suite Alignment, Asset Closure & Multi-Age Playwright Visual QA

**Files:**
- Modify: `src/client/game.css`, `src/client/polish.css` (`@media (max-height: 500px)` compact mobile landscape rules & reduced-motion guards)
- Modify legacy Hero-only test expectations in:
  - `tests/hero-room-20261011.test.mjs` (pin 4 Era Halls + 32 V5 `1B` bodies with `foot = [0.5, 0.931373]`, `healer.foot[1] >= 0.92`, `staffExtendedBelowBoots === 0`)
  - `tests/portrait-cards-20261004.test.mjs` (all 8 classes × 4 eras including Knight at Age 0)
  - `tests/code-ready-20261004.test.mjs` (line 70 Knight Age-0 portrait check)
  - `tests/f10-hero-wearables.test.mjs` (Hero Hall emits zero body stickers/masks; keep wearable file/Forge checks intact)
  - `tests/worn-gear-render-20261018.test.mjs` (socket-only Hero Hall contract; keep Forge anvil workpiece & `drawActor()` combat rig tests untouched!)
  - `tests/four-repairs-20261017.test.mjs` (equip/worn section + lines 409–426 Healer below-foot check updated to assert 0 opaque/non-shadow staff pixels `alpha > 170 || max(R,G,B) > 45` below `foot[1] * h`; never touch Kingdom/Story/Resource tests!)
  - `tests/round3-repairs-20261221.test.mjs` (remove obsolete no-bow/no-offhand body sticker SHA check; keep troop/gear/storage tests untouched!)
  - `tests/round4-closure-20261221.test.mjs` (Hero Room compass dais grounding check)
  - `tests/round6-repairs-20261222.test.mjs` (keep line 354 `.hero-spell-grid button.sigil .sigil-name` `line-height >= 1.18` passing — do NOT delete its CSS rule!)
  - `tests/visual-responsive-20261018.test.mjs` (lines 163–179 Hero skills/spellbook CSS, lines 420–438 Hero inventory CSS, line 458 `#resources` visible during `data-class-choice="1"`)
  - `tests/workstream5-polish-20261213.test.mjs` (Hero Room 3-mode dais shift & `2A`/`6C` checks)
  - `tests/client-repairs-20261218.test.mjs` (line 155 `.hero-inventory-heading h2` and lines 273–384 legacy Workstream 1 worn-gear body masking)
  - `tests/visual-placement-20261004.test.mjs` & `tests/visual-shell-20261005.test.mjs` (verify green without modification via `heroStage()` invariants)
  - `tests/e2e/multi-age-sync-e2e.test.mjs` (add `F25.6` importing canonical `kitEra(age)` from `src/client/hero-room.js` to verify 4 Era Halls + 32 Era Bodies + 32 Era Portraits across Ages `0..7`)

- [ ] **Step 1: Tune `@media (max-height: 500px)` (`825×375` and `933×424`) & reduced-motion CSS**

- Verify zero clipping, zero horizontal overflow, unobstructed hero on compass dais, `>=48px` tap targets for all medallions/sockets/tabs/buttons, `env(safe-area-inset-*)` padding, and all shimmer/pulse transitions disabled under `@media (prefers-reduced-motion: reduce)` and `#app[data-reduced-motion="1"]`.

- [ ] **Step 2: Verify 100% Static Asset Dependency Closure**

Run: `node scripts/asset-dependencies.mjs`  
Expected: JSON output with `"missing": []`, `"unresolvedTemplates": []`, and ALL 85 new files under `assets/derivatives/hero-hall-v5-20261228/` (4 halls + 32 heroes + 32 portraits + 9 skills + 8 spells) present in `files`.

- [ ] **Step 3: Run Complete Automated Test Suite**

Run: `npm test`  
Expected: **100% PASS, 0 failures, 0 regressions** across unit, integration, and E2E suites.

- [ ] **Step 4: Run Live Browser Visual & Interactive QA (Playwright / Chromium, 0 console/page errors)**

Start the local app server and capture & visually inspect screenshots verifying ALL of the following:
1. **Desktop `1280×720` & `1376×768` — First-Time Hero Selection (`2A`) in Age `0` (Stone Age):**
   - Switch through ALL 8 classes (`Knight`, `Ranger`, `Warlock`, `Mage`, `Paladin`, `Barbarian`, `Necromancer`, `Healer`) — confirm every circular portrait is dead-centered inside the left card, matches the full-body `ancient` `1B` hero 1:1, stands grounded dead-center on the Ancient Sovereign Hall dais, wears the Royal Sapphire Blue Crown-Compass crest, and displays `CHOOSE YOUR HERO` cleanly with modern painted resource icons in the top bar.
2. **All-Ages Progression Verification (`Ages 0, 3, 4, 7` → `ancient`, `medieval`, `powder`, `mech`):**
   - Capture Hero Hall (`3C + 4A`) across **Stone Age (0)**, **Medieval Age (3)**, **Gunpowder Age (4)**, and **Future Age (7)** — confirm BOTH the Hero Hall architecture AND the hero's costume/weapon AND portrait (Hero Hall, Adventure HUD, Tactical Plaque) evolve cleanly in lockstep while keeping the exact `(688, 582)` compass grounding and Royal Blue Crown-Compass banners!
3. **Equipment (`3C + 4A`) — Equip & Unequip All 6 Slots + Artifact:**
   - Equip items across all 6 slots — confirm glowing rarity borders & age-synced gear icons update cleanly in flanking pillars AND **ZERO worn-gear stickers/masks appear on the hero body**, while stats update accurately and persist across reload.
4. **Inventory (`5A+`) — Armory Drawer + Side-by-Side Comparison:**
   - Open Inventory — confirm shifted Era Hall dais centers hero at `X = 27.32%`, compact 6-slot left rail stays clear, clicking bag items updates `Currently Equipped` vs. `Stat Impact` (`+N`/`-N`) vs. `Selected in Bag` live, and 1-click Equip/Unequip works cleanly.
5. **Skills & Spellbook (`6C`):**
   - Open Skills & Spells — confirm all 9 carved-stone skills in 3 clear paths, `+1` attribute spend, active skill offer `LEARN`/`Decline`, all 8 carved-stone spells with live Wisdom tier unlock states, and Commander Name/Banner footer work cleanly.
6. **Compact Mobile Landscape (`825×375` & `933×424`):**
   - Capture `2A`, `3C+4A`, `5A+`, and `6C` at both viewports — confirm zero clipping, zero text overlap, `>=48px` tap targets, and clean safe-area padding.
7. **Non-Hero & Cross-View Smoke Check:** Confirm Home Screen (`#gate`), Kingdom view, Forge anvil workpiece preview, Adventure map hero portrait, Tactical battle hero plaque, and War Defense deployed 50px era-synced hero (zero worn-gear stickers) load cleanly with zero console errors.
