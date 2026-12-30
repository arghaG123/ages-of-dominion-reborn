# Ages of Dominion — Home Screen Redesign Plan (Approved: Grand Strategy Floating Left + Painted Game Icons)

**Date:** 2026-12-27  
**Status:** Owner-approved visual direction (`Concept 1 — Grand Strategy Floating Left`, **Painted Game Icons** variant, with **3D Forged-Gold & Obsidian Compass-Crown Brand Crest**).  
**Scope:** Redesign the Campaign Gate / Home screen (`view === 'home'`, `#gate`) only. No gameplay mechanics, save format, battle systems, or non-home screens are altered.

---

## 1. Approved Visual References (Single Source of Truth)

All approved reference assets are stored exclusively in `docs/plan/references/home-screen-redesign-20261227/` (no rejected concepts or alternate icon packs are kept in the repository):

1. **`docs/plan/references/home-screen-redesign-20261227/selected-home-prototype.html`** — Locked interactive live HTML reference (exact spacing, vignette, typography, chamfered CTA, borderless secondary links, Painted Game Icons, animations, dust motes, top-right utility medallions, and away-time report popover).
2. **`docs/plan/references/home-screen-redesign-20261227/selected-home-reference.jpg`** — AAA visual composition & lighting target over the existing title artwork (`assets/production/production-11-20261003/images/30-supporting-title.png`).
3. **`docs/plan/references/home-screen-redesign-20261227/brand-crest-source.png`** — Clean transparent RGBA cutout (`251×251`) of the exact owner-approved 3D forged-gold & dark-enamel 8-point compass-star + jeweled imperial crown brand crest.

---

## 2. Problems Solved by This Redesign

| Legacy Issue | Approved Solution |
|---|---|
| Opaque dark sidebar (`#gate`) blocks the golden sunrise & valley on the left third of `30-supporting-title.png`. | Full-bleed viewport backdrop with a soft left atmospheric vignette (`rgba(7,10,16,0.78)` fading to `0%` at `70%` width) so both the sunrise and castle keep breathe naturally. |
| Too much copy (`Campaign I: The Shattered Kingdom`, tagline paragraph, save reassurance sentence, `Away-time report` accordion, `v0.1.0 · Offline Local Campaign`). | Zero marketing fluff. Only the emblem + sculpted title, `CONTINUE` with compact 1-line subtext (`Stone Age · Day 1`), sleek `NEW CAMPAIGN` / `LOAD GAME`, icon-only top-right utilities, and subtle bottom-right `v0.1.0`. |
| Oversized dark form buttons with tiny `22px` icons. | One distinct chamfered obsidian & forged-gold primary banner (`28px` painted icon) + sleek borderless floating secondary links (`24px` painted icons) with gold diamond hover markers. |
| Generic `34px` flat yellow shield SVG brand icon. | `84px–116px` 3D sculpted forged-gold & dark-enamel compass-crown crest (`brand-crest-source.png`) with breathing golden halo and gentle float animation. |
| Static, plain text title. | Two-tier sculpted metallic gold serif lockup (`AGES OF` flanked by hairline rules, bold `DOMINION` with periodic diagonal specular sheen sweep, ornamental filigree curl divider). |
| `World Preview` button clutters the home screen. | Removed from `#gate-actions` on the home screen (not needed at the campaign gate). |

---

## 3. Asset & Dependency Plan

### 3.1 Brand Crest Production Asset
- **Source:** `docs/plan/references/home-screen-redesign-20261227/brand-crest-source.png` (`251×251` transparent RGBA).
- **Target Production Path:** `assets/derivatives/game-ui-icons-20261209/brand-crest.webp` (lossless or quality-95 RGBA WebP; optionally cleanly upscaled 2× to `502×502` using Lanczos + subtle sharpen if helpful for HiDPI displays, strictly preserving the exact crest pixels and clean transparent alpha edge without haloing).
- **Static Registry Wiring:** Add `'brand-crest': 'assets/derivatives/game-ui-icons-20261209/brand-crest.webp'` to `GAME_UI_ICON_FILES` in `src/client/game-icons.js`.
  - *Why:* `scripts/asset-dependencies.mjs` scans `src/` for static literal `assets/...` strings to enforce 100% web & Android APK asset closure. Registering it in `GAME_UI_ICON_FILES` guarantees automatic packaging and `resolveAssetUrl()` compatibility offline and inside Capacitor/Android WebView.

### 3.2 Approved Painted Game Icons Mapping (Zero New Icon Generation Needed)
Reuse the existing transparent hand-painted icons already registered in `src/client/game-icons.js`:

| Home Screen Control | `data-choice` / Element | Icon ID (`GAME_UI_ICON_FILES`) | Target Display Size |
|---|---|---|---|
| **Brand Crest** | `#gate-crest` | `'brand-crest'` (new asset from `brand-crest-source.png`) | Desktop `112×112px`, Compact `72×72px` |
| **Continue** (primary when saved) | `continue` | `'ui-play'` | `28×28px` (compact `24×24px`) |
| **New Campaign** | `new-campaign` | `'nav-war'` (crossed swords & shield) | `24×24px` (`28×28px` if empty-state primary) |
| **Load Game** (opens Save/Load drawer) | `open-load` | `'ui-story'` (bound leather tome/ledger) | `24×24px` |
| **Settings** (top-right medallion) | `open-settings` | `'ui-settings'` | `22×22px` inside `44–48px` circle |
| **Audio Mute/Unmute** (top-right medallion) | `toggle-audio` | Warm brushed-gold beveled speaker SVG (with diagonal slash when muted) | `18×18px` inside `44–48px` circle |
| **Away-Time Report** (top-right medallion) | `#gate-report` `<summary>` | `'ui-quests'` (sealed parchment scroll) + pulsing amber badge dot | `22×22px` inside `44–48px` circle |

> **Rule:** Never render `open-world-preview` / `World preview` on `#gate-actions`. Keep `openCampaignWorldSelect` and `campaignMapSelect` functions intact in `src/client/main.js` so no unrelated overlay tests break, but do not expose a `World preview` button on the home screen.

---

## 4. Exact Visual & Layout Specification

### 4.1 Color & Surface Tokens
- **Atmospheric Vignette Overlay:**  
  `linear-gradient(90deg, rgba(7, 10, 16, 0.78) 0%, rgba(7, 10, 16, 0.44) 30%, rgba(7, 10, 16, 0.06) 54%, rgba(7, 10, 16, 0) 70%)`
- **Metallic Sculpted Gold Title Gradient (`#gate-title`):**  
  `linear-gradient(180deg, #fff9e5 0%, #f5d484 28%, #cf9533 58%, #8f5c14 84%, #e6bc61 100%)` with `background-clip: text; color: transparent;` and restrained crisp shadow `drop-shadow(0 3px 9px rgba(5, 8, 12, 0.94)) drop-shadow(0 1px 0 rgba(0, 0, 0, 0.95))`.
- **Primary Chamfered CTA Frame (`.gate-primary-wrap`):**
  - `padding: 1.5px`
  - `clip-path: polygon(12px 0%, calc(100% - 12px) 0%, 100% 50%, calc(100% - 12px) 100%, 12px 100%, 0% 50%)`
  - Border gradient: `linear-gradient(180deg, #fce5a4 0%, #cc9332 52%, #865814 100%)`
  - Inner fill: `linear-gradient(180deg, rgba(25, 32, 46, 0.92) 0%, rgba(12, 16, 24, 0.96) 100%)`
  - Hover fill: `linear-gradient(180deg, rgba(52, 42, 24, 0.94) 0%, rgba(23, 19, 13, 0.97) 100%)` + `transform: translateY(-1.5px) scale(1.018)` + warm gold glow `drop-shadow(0 0 16px rgba(246, 192, 70, 0.48))`
- **Secondary Borderless Links (`.gate-nav-link`):**
  - Transparent background, zero border, uppercase tracked serif/sans (`letter-spacing: 0.15em`), warm parchment `#f0e5cc` (`New Campaign`) and `#dcd0b6` (`Load Game`).
  - Hover: `transform: translateX(6px)`, `#fff7df`, and a `5px × 5px` rotated gold diamond (`#f6ca64`, glow `0 0 9px #f6ca64`) appearing to the left via `::before`.
- **Top-Right Utility Medallions (`.gate-util-btn`):**
  - Circular (`border-radius: 50%`), `radial-gradient(circle at 32% 28%, rgba(42, 49, 64, 0.85) 0%, rgba(14, 19, 28, 0.88) 100%)`, `backdrop-filter: blur(8px)`, `border: 1.5px solid rgba(235, 194, 112, 0.55)`, hover border `#ffe39b` + subtle lift.
- **Painted Icon Enhancement (`.gate-icon-glow`):**
  - `filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.85)) drop-shadow(0 0 6px rgba(245, 195, 86, 0.25))`
  - Hover on parent button: `transform: scale(1.08)` + brighter gold drop shadow.

### 4.2 Spatial Architecture (Desktop & Compact Mobile Landscape)
- **`#gate` Container:**
  - Spans the full stage (`position: absolute; inset: 0; z-index: 4; pointer-events: none;`).
  - No opaque sidebar box, no right border.
- **Left Floating Column (`.gate-left`):**
  - `pointer-events: auto; height: 100%; display: flex; flex-direction: column; justify-content: space-between;`
  - Width: `min(420px, 46%)`; Padding: `clamp(20px, 4.5vh, 44px) clamp(20px, 3.5vw, 48px)` respecting `env(safe-area-inset-left)` and `env(safe-area-inset-top/bottom)`.
  - **Upper-Left Lockup (`.gate-brand`):** Centered horizontally inside the left column (`align-items: center; text-align: center;`):
    1. `#gate-crest` (`112×112px` desktop, `72×72px` compact height `<=500px`).
    2. `#gate-title` (`margin-top: -4px`):
       - Flanking hairline gold gradients + `AGES OF` (`11–13px`, `0.28em` tracking).
       - `DOMINION` (`clamp(24px, 3.3vw, 44px)`, `0.08em` tracking) wrapped in an `overflow: hidden` container hosting `.gate-title-sheen`.
       - Ornamental gold filigree curl SVG (`128–156px × 12px`).
    3. `#gate-line` — **hidden by default** in normal saved/empty states (`hidden` attribute set in JS). Displayed ONLY as a compact warning pill when `initial.status === 'DAMAGED'` or `initial.status === 'UNAVAILABLE'` so players never lose recovery guidance.
  - **Lower-Left Action Stack (`#gate-actions`):**
    - Flex column, `align-items: flex-start; gap: 12px;`.
    - **Saved Campaign State (`data-campaign-state="saved"`):**
      1. Primary chamfered CTA: `CONTINUE` with compact 1-line subtext `${ageName} · Day ${state.day}` (e.g., `Stone Age · Day 1`) and `ui-play` icon. Width `clamp(220px, 22vw, 276px)`, `min-height: 52px`.
      2. Secondary borderless link: `NEW CAMPAIGN` (`nav-war` icon, `min-height: 44px` desktop / `48px` compact touch).
      3. Secondary borderless link: `LOAD GAME` (`data-choice="open-load"`, `ui-story` icon, `min-height: 44px` desktop / `48px` compact touch).
    - **Empty Campaign State (`data-campaign-state="empty"`):**
      1. Primary chamfered CTA: `NEW CAMPAIGN` (`data-choice="new-campaign"`, `nav-war` icon, subtext `Begin Your Reign`).
      2. Secondary borderless link: `LOAD GAME` (`data-choice="open-load"`, `ui-story` icon, opens Import / Save panel).
- **Top-Right Utility Cluster (`#gate-utilities`):**
  - `position: absolute; top: clamp(12px, 2.4vh, 22px); right: max(clamp(12px, 2vw, 24px), env(safe-area-inset-right)); z-index: 20; display: flex; align-items: center; gap: 10px; pointer-events: auto;`
  - Contains:
    1. Settings medallion (`button[data-choice="open-settings"]`, `aria-label="Settings"`).
    2. Audio medallion (`button[data-choice="toggle-audio"]`, `aria-label="Toggle audio"`, `aria-pressed`).
    3. Away-time Report (`<details id="gate-report" hidden>`):
       - `<summary role="status" aria-label="Away-time report">` styled as the 3rd circular medallion (`ui-quests` icon + `.gate-report-dot` pulsing amber indicator, hiding native `::marker`).
       - `.gate-report-popover` anchored cleanly below-right (`position: absolute; top: calc(100% + 10px); right: 0; width: min(280px, 72vw);`) with frosted obsidian glass (`rgba(12,17,26,0.94)`, `backdrop-filter: blur(12px)`, `border: 1px solid rgba(245,195,91,0.48)`), heading `Away-Time Report`, `#gate-report-copy`, and `#gate-report-dismiss` (`min-height: 40px`).
       - *Compatibility:* Keeping `<details id="gate-report" hidden>` with `#gate-report-copy` and `#gate-report-dismiss` preserves 100% E2E test compatibility (`tests/e2e/tier5-adversarial-hardening.test.mjs` L146) and keyboard/screen-reader accessibility!
- **Bottom-Right Version Tag (`#gate-version`):**
  - Text: `v0.1.0`
  - `position: absolute; bottom: max(10px, env(safe-area-inset-bottom)); right: max(14px, env(safe-area-inset-right)); font-size: 11px; letter-spacing: 0.16em; color: rgba(232, 217, 184, 0.6); pointer-events: none;`

### 4.3 Compact Mobile Landscape Adaptation (`@media (max-height: 500px)` — `825×375` & `933×424`)
- Preserve full backdrop cover (`coverCamera([1376, 768], width, height)`) with zero gutters.
- `.gate-left`: `padding: 12px max(16px, env(safe-area-inset-left)) 12px; max-width: 48%;`
- `#gate-crest`: `68px × 68px`.
- `#gate-title` main word (`DOMINION`): `24px–28px`; filigree width `110px`.
- `#gate-actions`: `gap: 6px`; primary CTA `min-height: 48px`, secondary links `min-height: 48px` (satisfies WCAG/mobile touch-target contract and `short landscape keeps home actions at 48px`).
- `#gate-utilities` buttons: `48px × 48px` tap targets (`gap: 8px`).
- When the Save/Load side `#panel` is open (`.panel-open`), `#gate-utilities` stays clear or shifts/hides gracefully behind `#panel` (`z-index` below `#panel`) so `#panel-close` is never obstructed.

---

## 5. Animation & Motion Performance Specification

All animations MUST be GPU-composited (`transform`, `opacity`, `filter` only — no `width`/`height`/`top`/`left` animation) and strictly respect reduced motion:

1. **Ambient Backdrop Ken Burns Drift:**
   - Apply subtle slow zoom/pan (`26s ease-in-out infinite`: `scale(1.02) translate3d(0, 0, 0)` → `scale(1.075) translate3d(-1.2%, -0.7%, 0)`) to the `#frame` media wrapper while `#app[data-view="home"]` (without modifying the native `<image x="0" y="0" width="1376" height="768">` SVG geometry in `home()`).
   - Ensure `#stage` / `#frame` clips overflow cleanly so no edges ever expose empty background.
2. **Staggered Entrance Reveal (triggered on entering `home`):**
   - `#gate-crest`: `750ms cubic-bezier(0.22, 1, 0.36, 1)` fade + scale `0.86 → 1` + `translate3d(0, -10px, 0) → 0`.
   - `#gate-title`: `850ms cubic-bezier(0.22, 1, 0.36, 1)` (`170ms` delay) fade + letter-spacing settle `0.2em → 0.08em` + `translate3d(0, 10px, 0) → 0`.
   - `#gate-actions`: `650ms cubic-bezier(0.22, 1, 0.36, 1)` (`340ms` delay) fade + `translate3d(-14px, 0, 0) → 0`.
3. **Idle Living Atmosphere:**
   - Brand crest breathing glow + subtle `2.5px` float (`4.8s ease-in-out infinite`).
   - Periodic metallic sheen sweep across `DOMINION` (`5.2s cubic-bezier(0.4, 0, 0.2, 1) 1s infinite`).
   - Pulsing amber alert dot on `#gate-report` when `!report.hidden` (`2.2s ease-in-out infinite`).
   - Sunlit floating dust motes (`<canvas id="gate-motes">`):
     - Pre-allocate 28 particle objects once (zero per-frame heap allocation).
     - Cap DPR at `Math.min(window.devicePixelRatio || 1, 2)`.
     - **Lifecycle guard:** Start loop ONLY when `view === 'home' && !isReducedMotion() && !document.hidden`. Immediately `cancelAnimationFrame()` and clear the canvas whenever `view !== 'home'`, `reducedMotion` turns on, or `document.visibilitychange` hides the tab.
4. **Reduced Motion Compliance:**
   - Disable/pause all CSS keyframe animations and the dust-motes canvas under BOTH `@media (prefers-reduced-motion: reduce)` AND `#app[data-reduced-motion="1"]` (sync `#app.dataset.reducedMotion = state?.settings?.reducedMotion ? '1' : '0'` in `render()`).

---

## 6. Exact File-by-File Implementation Plan

1. **Create production crest asset & register it:**
   - Convert `docs/plan/references/home-screen-redesign-20261227/brand-crest-source.png` → `assets/derivatives/game-ui-icons-20261209/brand-crest.webp` (preserve crisp RGBA transparency).
   - Register `'brand-crest': 'assets/derivatives/game-ui-icons-20261209/brand-crest.webp'` in `src/client/game-icons.js`.
2. **Update `index.html` (lines 35–55):**
   - Replace the `#gate` markup with:
     - `<canvas id="gate-motes" aria-hidden="true"></canvas>`
     - `<div class="gate-vignette" aria-hidden="true"></div>`
     - `<div id="gate-utilities" aria-label="Home utilities">` (containing Settings button, Audio toggle button, and `<details id="gate-report" hidden>` with `<summary role="status" aria-label="Away-time report">`, `.gate-report-popover`, `#gate-report-copy`, `#gate-report-dismiss`)
     - `<div class="gate-left">` containing `.gate-brand` (`#gate-crest`, two-tier `#gate-title` with `.gate-title-sheen` + filigree SVG, `#gate-line` hidden by default) and `#gate-actions`
     - `<p id="gate-version">v0.1.0</p>`
   - Remove `#gate-kicker` and `#gate-tagline` from the DOM (no unused clutter copy).
3. **Update `src/client/game.css` (lines 425–540) and clean up legacy overrides in `src/client/polish.css` (lines 76–79 and 1194–1228):**
   - **Critical:** `src/client/polish.css` loads AFTER `game.css` and currently forces `#gate` to a fixed `clamp(260px, 30vw, 400px)` width and forces `#gate-actions` into a 2-column button grid! You MUST remove/replace lines 76–79 and 1194–1228 in `src/client/polish.css` so they do not override the new full-bleed floating layout, chamfered CTA, borderless secondary links, or top-right `#gate-report` popover.
   - Add all new `#gate`, `.gate-vignette`, `.gate-left`, `.gate-brand`, `#gate-crest`, `#gate-title`, `.gate-primary-wrap`, `.gate-nav-link`, `#gate-utilities`, `.gate-util-btn`, `#gate-report`, `#gate-version`, animation keyframes, compact landscape (`@media (max-height: 500px)`), and `@media (prefers-reduced-motion: reduce)` / `[data-reduced-motion="1"]` rules cleanly.
4. **Update `src/client/main.js` (`paintGate()`, `home()`, audio toggle, motes controller, `render()`):**
   - In `paintGate()`:
     - Mount the 3D brand crest image into `#gate-crest` via `gameIconElement('brand-crest')` (only once if already mounted).
     - Show `#gate-line` ONLY when `initial.status === 'UNAVAILABLE'` or `(!state && initial.status === 'DAMAGED')`; otherwise set `$('gate-line').hidden = true`.
     - Populate `#gate-actions` with:
       - If `state`: Chamfered primary `Continue` (`data-choice="continue"`, `ui-play`, subtext `${data.AGES[state.age].n} · Day ${state.day}`), borderless `New Campaign` (`data-choice="new-campaign"`, `nav-war`), borderless `Load Game` (`data-choice="open-load"`, `ui-story`).
       - If `!state`: Chamfered primary `New Campaign` (`data-choice="new-campaign"`, `nav-war`, subtext `Begin Your Reign`), borderless `Load Game` (`data-choice="open-load"`, `ui-story`).
     - **Do NOT add `World preview` (`open-world-preview`) to `#gate-actions`.**
     - Wire top-right `#gate-utilities`:
       - Settings (`data-choice="open-settings"`, `ui-settings`) → `openSettings('home')`.
       - Audio (`data-choice="toggle-audio"`, brushed-gold beveled speaker SVG):
         - When `state` exists: toggle between muted (`music: 0, sfx: 0`, saving previous non-zero volumes in module memory `lastAudioLevels`) and restored (`music: lastAudioLevels.music || 0.6, sfx: lastAudioLevels.sfx || 0.6`) via `act('SETTINGS', ...)`; reflect muted state with `aria-pressed` and a diagonal mute slash on the SVG.
         - When `!state`: reflect muted/disabled gracefully (`disabled` or opens a subtle status message / Settings) without throwing errors.
       - Away-time Report (`#gate-report`): preserve `report.hidden = !showResume` and `$('gate-report-copy').textContent = showResume ? ... : ''`, plus keep existing `#gate-report-dismiss` handler closing the `<details>` (`report.open = false`) when dismissed.
   - Sync `document.getElementById('app').dataset.reducedMotion = state?.settings?.reducedMotion ? '1' : '0'` in `render()`.
   - Start/stop the `#gate-motes` RAF loop cleanly when entering/leaving `view === 'home'` (and on `visibilitychange`).
   - Preserve all existing save/load/import/export/backup recovery buttons in `home()`'s right-side `#panel` (`#choices`) and preserve `TITLE_BACKDROP` native `1376×768` rendering and `coverCamera` untouched.
5. **Update Home Gate Contract Tests:**
   - Update legacy string-regex assertions for the old sidebar/grid/tagline layout in:
     - `tests/visual-responsive-20261018.test.mjs` (lines 40–43, 76, 202–203, 220–223) — assert the new `#gate-report` top-right popover, restrained metallic title shadow, `>=48px` compact landscape home targets, and new primary/secondary home actions (`Continue`, `New Campaign`, `Load Game`, top-right `Settings`, no `World preview`).
     - `tests/workstream5-polish-20261213.test.mjs` (lines 114–119) — assert `#gate-crest`, `#gate-title`, `#gate-version`, and absence of legacy tagline clutter.
   - Verify `tests/e2e/tier5-adversarial-hardening.test.mjs` (L146 `#gate-report` & `[data-choice="continue"]`) passes without modification.

---

## 7. Verification & Acceptance Checklist

1. **Automated Tests & Asset Closure:**
   - `node scripts/asset-dependencies.mjs` reports `missing: []` and includes `assets/derivatives/game-ui-icons-20261209/brand-crest.webp`.
   - `npm test` (full Node test suite) passes 100% with zero failures.
2. **Visual & Interactive Browser QA (Playwright / Chromium, zero console/page errors):**
   - **Desktop `1280×720` (Saved Campaign):** Full castle + golden sunrise visible; soft left vignette; 3D brand crest + animated `AGES OF DOMINION` sheen top-left; chamfered `CONTINUE` (`Stone Age · Day 1`) + borderless `NEW CAMPAIGN` & `LOAD GAME` bottom-left; `Settings`, `Audio`, and `Away-time Report` (with amber dot when away report active) medallions top-right; subtle `v0.1.0` bottom-right; ZERO `World Preview` button; ZERO marketing blurb.
   - **Desktop `1280×720` (Empty Campaign):** `NEW CAMPAIGN` becomes the chamfered primary banner + `LOAD GAME` borderless below; no broken audio click; `Settings` & `Load Game` work cleanly.
   - **Desktop `1280×720` (Damaged Save):** `#gate-line` recovery alert appears cleanly without overflowing; `Restore valid backup` / `Export damaged save` remain reachable in the Save/Load panel.
   - **Compact Mobile Landscape `825×375` and `933×424`:** Zero clipping, zero overlap between left menu and castle keep, all buttons and utility medallions `>=48px` touch height, away-time report popover stays inside viewport bounds.
   - **Motion & Performance:** Reduced-motion (`prefers-reduced-motion: reduce` and in-game `Reduced motion on`) stops all animations and the motes canvas; navigating into Kingdom cancels the `#gate-motes` RAF loop cleanly.
