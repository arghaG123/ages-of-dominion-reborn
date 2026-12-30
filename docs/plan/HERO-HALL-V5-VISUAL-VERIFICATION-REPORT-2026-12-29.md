# Ages of Dominion Reborn — Independent Visual & All-Ages Verification Report (Hero Hall V5)

**Date:** 2026-12-29  
**Verdict:** **INCOMPLETE — RETURN FOR TARGETED VISUAL, ART & NAVIGATION REPAIRS**  
**Scope Verified:** All 8 Campaign Ages (`0` Stone → `7` Future), all 4 Kit Eras (`ancient`, `medieval`, `powder`, `mech`), all 8 Hero Classes (`32` full-body heroes + `32` portraits + `4` Era Halls + `17` carved-stone skill/spell medallions), live Chromium renders at `1376×768` (1:1 against approved Master Studio V5), `1280×720`, `825×375`, and `933×424`, plus cross-views (Adventure, Tactical, War Defense, Kingdom), static asset closure, and automated test suites.  
**Verification Method:** Unmodified production app served locally (`scripts/serve.mjs`) with schema-validated (`validate()` + `encode()`) multi-age campaign saves seeded in isolated Playwright contexts (`0` edits to source code, assets, tests, saves, or Git).

---

## 1. Executive Summary & Automated Gate Results

| Verification Check | Result | Empirical Evidence |
|---|---|---|
| **Static Asset Closure** (`node scripts/asset-dependencies.mjs`) | **PASS** | Exit `0`; `764` total files, `missing: []`, `unresolvedTemplates: []`, all `85 / 85` canonical V5 files under `assets/derivatives/hero-hall-v5-20261228/` present. |
| **Locked Medieval & Icon Byte Integrity** | **PASS** | `8 / 8` Medieval grounded hero PNGs match locked V5 references byte-for-byte; `17 / 17` skill & spell WebPs match `design-preview/art/` byte-for-byte; `4 / 4` Era Hall SHA-256 hashes match `src/data/hero-halls-20261228.json`. |
| **Below-Boot Prop Check (All 32 Heroes)** | **PASS (Semantic)** | `0` colored/non-shadow prop pixels (`maxRGB > 45`) below row `760` across all `32 / 32` plates (`belowCol = {}` for all 4 eras). High-alpha dark shadow pixels (`alpha > 170`, `maxRGB <= 16`) exist by design in the locked contact-shadow pad. |
| **Zero Worn-Gear Body Stickers / Masks** | **PASS** | `0` `[data-worn-slot]`, `[data-boot-overlay]`, or `<mask>` elements in Hero Selection, Hero Hall, Inventory, and War Defense (Ages 3 & 7). |
| **E2E Test Suite** (`node --test tests/e2e/*.test.mjs`) | **PASS** | **106 / 106 passed**, `0` failed, `0` skipped (`F25.6` all-ages V5 sync + `Tier5-4` multi-age browser E2E green). |
| **Unit & Integration Suite** (`npm test`) | **576 / 578 PASS (2 Pre-Existing Missing Historical Fixtures)** | All Hero Hall, Portrait, Worn-Gear, Responsive, Asset-Dependencies, and Workstream tests **PASS 100%**. The 2 failures are missing pre-V5 historical QA fixtures outside V5 scope: `qa/pro-repair-20261214-1600/.tmp-profiles/journeyc-checkpoints/witness-c-future-age7.json` (`tests/round3-repairs-20261221.test.mjs:104`) and `qa/pro-repair-20261221-1647/journey-ledger.mjs` (`tests/round4-closure-20261221.test.mjs:1`). |
| **Live Browser Console / Page / HTTP Errors** | **PASS** | **0 console errors, 0 page errors, 0 HTTP 404s** across all 26 live multi-viewport / cross-view probes (`1376×768`, `1280×720`, `825×375`, `933×424`). |
| **All-Ages Architecture, Dais Grounding & Cross-View Identity** | **PASS** | All 4 Era Halls (`ancient`, `medieval`, `powder`, `mech`) render with unified Royal Blue & Burnished Gold Crown-Compass pillar banners and dead-center `(688, 582)` dais grounding (`ancient/powder/mech` dead-on; locked `medieval` preserved). Hero boots sit above the bottom dock on all 4 viewports (`footY=278 < dockY=300` at `825×375`; `footY=315 < dockY=349` at `933×424`). Adventure HUD portraits (Ages 0/3/4/7), Tactical Hero Plaque, Adventure-origin Spellbook terrain, and War Defense 50px heroes all sync cleanly. |
| **Hero Navigation, Art Cutouts & V5 Visual Fidelity** | **FAIL — 18 Confirmed Defects (5 P0, 7 P1, 6 P2)** | Detailed below with exact files, line numbers, CSS specificity root causes, and measurements. |

---

## 2. Detailed Defect Register (All Verified Major & Minor Discrepancies)

### P0 — Critical Functional, Navigation, Art Cutout & Class-Identity Blockers

#### P0-1. Player Trapped in Hero Hall — Primary Navigation (`#nav`) Hidden Without Any Visible Return Control
- **Where:** `src/client/polish.css:3806` (`#app[data-view="hero"] #nav { display: none !important; }`) and `src/client/main.js:11153–11185` (`menuDestinations` only lists `Forge, Market, Story, Settings, Help, Home` — no `Kingdom`, `Adventure`, `Army`, or `War`).
- **Observed Impact:** Entering Hero Hall hides all 5 primary screen nav buttons (`#nav`) and provides zero visible button to return to Kingdom, Adventure, Army, or War. On mobile/touch devices (no `Escape` key), players cannot leave Hero Hall directly without detouring through `Menu → Forge/Market`.
- **Required Fix:** Keep `#nav` hidden ONLY during first-time Hero Selection (`#app[data-class-choice="1"]`). On live Hero Hall (`!classOpen`), either provide a clean non-overlapping top-header `Kingdom` / `Back` pill beside `#brand` (or a compact horizontal `#nav` bar in the top header strip) AND add `Kingdom` / `Adventure` / `Army` / `War` return paths so touchscreen players can always exit Hero Hall in 1 tap without overlapping the left equipment pillar or inventory rail.

#### P0-2. Visible Transparent Alpha Holes Punched Through Hero Armor & White Matte Halo Fringe
Verified empirically by compositing all 32 hero PNGs over a `#b423a0` bright-magenta transparency detector:
- **`assets/derivatives/hero-hall-v5-20261228/heroes/hero-knight-powder.png`:** Visible transparent hole straight through the bright specular highlight on his upper-left silver breastplate + jagged cutout along the bright upper saber edge.
- **`assets/derivatives/hero-hall-v5-20261228/heroes/hero-knight-mech.png`:** Multiple transparent alpha holes straight through his white chest, right bicep, and thigh armor plates.
- **`assets/derivatives/hero-hall-v5-20261228/heroes/hero-paladin-mech.png`:** Visible transparent alpha hole punched through his left shoulder white armor plate.
- **`assets/derivatives/hero-hall-v5-20261228/heroes/hero-mage-mech.png`:** Large transparent alpha holes punched through his white armor/thigh plates and floating holographic runes.
- **`assets/derivatives/hero-hall-v5-20261228/heroes/hero-healer-mech.png`:** Visible bright white matte halo/fringe clinging around her cream-white coat hems, lapels, hair, and glowing green botanical staff orb.
- **Root Cause:** Global near-white chroma thresholding removed interior white/silver highlights instead of border-only flood-fill + interior-body mask protection and edge color decontamination.

#### P0-3. Class Silhouette, Costume & Weapon Mismatches in `powder` and `mech` Hero Art
- **`hero-mage-mech.png` (`Mech Mage`):** Wearing bulky rigid full-body white-and-gold exo-plate armor nearly identical to `Mech Knight` and `Mech Paladin`, instead of the Task 2 specified flowing `"ivory-ceramic & azure tech-arcanist coat"`. Must read unmistakably as a caster/Mage silhouette.
- **`hero-knight-mech.png` (`Mech Knight`):** Missing the required **Royal Sapphire Blue Crown-Compass CAPE** (only a tiny waist flap on his left hip), narrow stiff `458×816` stance holding a thin plasma sword straight down between his knees, and undersized head/shoulders relative to Ancient/Medieval Knight. Regenerate with a heroic broad stance, flowing royal-blue cape, prominent Crown-Compass chest/tabard crest, and energy-edged greatsword.
- **`hero-warlock-powder.png` (`Powder Warlock`):** Holding a **short waist-height scepter/torch** instead of the specified full-length `"brass amethyst lantern-staff"` (Ancient, Medieval, and Mech Warlock all hold full-length staffs). Also his Crown-Compass emblem is a tiny muted patch on his side lapel instead of a clear chest/stole crest.
- **`hero-healer-powder.png` (`Powder Healer`):** Holding a **tiny short green hand-wand/mirror** ending at elbow level instead of the specified full-length `"brass botanical sun-wreath staff"` (Ancient, Medieval, and Mech Healer all hold full-length staffs).
- **`hero-knight-powder.png` (`Powder Knight`):** Vertical upright saber pokes to `y = 0`, compressing his body/head scale ~10% smaller than the other classes (`448×816`) in a narrow stiff stance. Repose with an angled saber (never protruding vertically above the head) and full heroic shoulder/head scale matching Medieval Knight.

#### P0-4. Portrait Centering, Scale & Crop Mismatches (`32` Portraits Audit)
- **`port-healer-mech.webp` (`Mech Healer`):** Head is visibly **shifted RIGHT of center** inside the circular medallion with her glowing green staff orb floating awkwardly on the far left edge, leaving dark empty space on the left. Re-crop dead-center on her face/shoulders/chest crest to match Ancient/Medieval/Powder Healer.
- **`port-knight-powder.webp` & `port-paladin-powder.webp`:** Both are **zoomed out noticeably farther** (smaller head, excessive empty headroom) than the other 30 portraits, and `port-knight-powder.webp` has a vertical saber blade cutting up the left side of the circle. Re-crop tightly to match Medieval Knight/Paladin head-to-circle ratio.
- **`port-ranger-powder.webp` & `hero-ranger-powder.png`:** Cloak hue is overly saturated kelly-green compared to the muted forest-moss emerald of Ancient/Medieval/Mech Ranger. Harmonize cloak saturation to match Medieval Ranger.
- **`port-ranger-mech.webp`, `port-warlock-mech.webp`, `port-necromancer-mech.webp`, `port-warlock-powder.webp`:** Floating glowing weapon tips/drone/skull fragments intrude at the circular medallion rim; tighten portrait crop slightly so the medallion stays cleanly focused on head, shoulders, and Crown-Compass crest.

#### P0-5. `6C` Skill Tree Cards Completely Hidden on `825×375` Mobile & Row 3 Clipped at `1280×720`
- **Observed (`live_mobile_825.png`, `live_1280_age3_adv_spellbook.png`):**
  - At **`825×375`**, the combined top mastery ribbon (~90px), bottom dock (70px), and `LEVEL-UP OFFER` strip (54px) compress the scrolling `Grand Mastery · Three Paths` viewport to **~25px tall** — **ZERO skill cards are visible** without scrolling (only the `WARFARE MASTERY` heading and a 5px gold border sliver show!). At **`933×424`**, only a cramped slice of Row 1 fits, and Row 1 of the Spellbook clips `5 MP` / `READY` off the bottom on `825×375`.
  - At **`1280×720`**, Row 3 (`ARCANE & FORTUNE`: Wisdom, Luck, First Aid) has its bottom half clipped behind the `LEVEL-UP OFFER` bar before scrolling.
- **Required Fix:**
  - On desktop (`1280×720` / `1376×768`), rebuild skill cards into V5's compact horizontal layout (`[40×40 icon] | [Name / Effect / Pips + Rank] | [OFFER badge]`) so all 3 paths (`9` skills) + `LEVEL-UP OFFER` fit 100% cleanly without scrolling or clipping.
  - On compact mobile landscape (`max-height: 500px`), compact the mastery ribbon into a single slim row (`<=44px` tall) and display **ONLY the active tab pane** (`data-codex-tab="skills"` shows full-width Skill Tree; `data-codex-tab="spells"` shows full-width 4×2 Spellbook) instead of cramming both panes side-by-side into a 25px-tall slit!

---

### P1 — High-Visibility Visual Mismatches vs. Approved V5 Master Studio (`1376×768` & `1280×720`)

#### P1-1. `6C` Spellbook Medallions Crushed to `22×22px` Dots & Left-Aligned + Skill Card Layout Broken by CSS ID Specificity Collision
- **Exact Root Cause Found:**
  1. `src/client/polish.css:3087` (`#choices button .game-ui-icon { width: 22px; height: 22px; }`, specificity `(1,1,1)`) overrides `.hero-spellbook-pane .hero-spell-grid button.sigil .game-ui-icon` (`46×46px`, specificity `(0,4,1)`), shrinking every carved-stone spell medallion to a tiny `22px` dot!
  2. `src/client/game.css:1271` (`#choices button { text-align: left; }`, specificity `(1,0,1)`) overrides `.hero-spellbook-pane .hero-spell-grid button.sigil` (`text-align: center`, specificity `(0,3,1)`), jamming all spell text onto the left wall and leaving half the Spellbook pane empty void!
  3. `src/client/game.css:1300` (`button.sigil { grid-template-columns: 30px minmax(0, 1fr) auto; }`) leaks into `#choices.hero-v5-codex .hero-skill-choice`, scattering `OFFER`, icon, name, rank, and 3 pips erratically across 3 misaligned columns while putting the effect text in a separate box below.
  4. **Close Button Overlap:** `#panel-close` (`X` button at `top: 8px; right: 8px`) physically overlaps the right edge of the `Mana 90/90 · Wisdom Tier 3` stat box inside `.hero-codex-ribbon` (`sbs_04_skills_6c.png`).
  5. **Dimmed Era Hall Backdrop Blanked:** `src/client/polish.css:3810` sets `#stage-field.hero-codex-context #world { opacity: 0; }` instead of subtly dimming/blurring the live Era Hall backdrop behind the `6C` codex as specified in Task 8.
- **Required Fix:** Scope all `6C` codex button/icon rules under `#choices.hero-v5-codex` (beating `#choices button` specificity), enlarge carved-stone spell medallions to `52–56px` centered with top-right blue `MP` pill, centered serif spell name (`line-height >= 1.18`), subtle tier/lock status (`Req Wis 3` dashed locked style for locked spells, golden glow on selected spell), `Wisdom X · Tiers 1–Y Unlocked` header on the Spellbook pane, horizontal V5 skill cards with clean top-right `OFFER` pill, proper padding so `#panel-close` never touches `Mana / Wisdom`, and dimmed blurred Era Hall (`opacity: 0.28; filter: blur(5px)`) behind `6C` (preserving Adventure terrain when opened from Adventure).

#### P1-2. `4A` Equipment Pillar Cards Diverge Visually from Approved V5 Prototype (`sbs_02_hall_3c_4a.png`)
- **Observed Differences vs. `v5-03-hall-3c-equip-4a.png`:**
  1. Thick bright green/yellow/purple neon borders wrap the entire `318px` card instead of V5's refined obsidian-gold outer card with **glowing rarity border + rarity stars (`★`..`★★★★`) framing the `68×68px` inner icon socket**!
  2. Equipped cards **omit the uppercase SLOT NAME** (`HELM`, `WEAPON`, `OFFHAND`, `ARMOR`, `BOOTS`, `ACCESSORY`), replacing it with `FINE · MEDIEVAL AGE`, and then redundantly repeat quality in the item title (`Great Helm · Fine`).
  3. Stat line prints lowercase `kno +4` / `atk +12` instead of V5's crisp colored **Rarity Pill + Bold Uppercase Stat** (`[RELIC] +12 ATK`, `[MASTER] +8 DEF`, `[FINE] +4 KNO`).
  4. All 8 ages display generic **`Offhand · Master`** because `reference-data.json` `GEAR` only defines `weapon/armor/helm/boots` names. Add age-synced presentation display names in `itemTitle()` (`src/client/main.js:6357`) for `offhand` across Ages `0..7` (e.g., `Stone Buckler`, `Bronze Shield`, `Iron Kite Shield`, `Crown Kite Shield`, `Cavalry Buckler`, `Ironclad Buckler`, `Ballistic Shield`, `Energy Aegis`) without mutating `reference-data.json` or core rules.
  5. The 3 cards on each pillar are tightly bunched vertically (`gap: 10px`) instead of spaced evenly (`gap: 20–24px`) along the architectural columns like V5.

#### P1-3. Bottom Commander Dock Clunky 2-Row Box vs. V5 Sleek Single-Row Pill Dock (`sbs_02`, `sbs_03`, `sbs_04`)
- **Observed Differences:**
  - Live dock (`polish.css:3986`) is `1020px` wide × `77px` tall with 2 stacked rows, a 500px-wide XP bar, plain blue rectangular buttons, missing inventory count pill (`Inventory 9`), missing gold points badge (`Skills 2 PTS`), and 2-line wrapping on `Industrial Age` / `Modern Age` (`live_all8_ages_part2.png`).
  - Approved V5 dock is a compact centered single-row obsidian-gold pill (`~56px` tall, `~820–900px` wide on desktop) with `[Commander · Class Lv 12 + slim XP bar / ATK · DEF · PWR · KNO · MP]` on the left and rounded pill tabs `[EQUIPMENT] [INVENTORY (9)] [SKILLS (2 PTS)] [SPELLBOOK]` (warm forged-gold active pill, emerald count badge, gold points badge) on the right.

#### P1-4. `5A+` Armory Drawer Visual Polish, Action Order, Unframed Compare Icons & Hall Right-Edge Seam (`sbs_03_inventory_5a.png`)
- **Observed Differences vs. `v5-04-inv-5a-plus-compare.png`:**
  1. **Hard Vertical Cutoff Seam Behind Drawer Top:** Shifting the `1376px` hall by `-312px` ends the painting abruptly at `x = 1064px`, exposing an ugly dark-black vertical slice above the Armory Drawer (`x = 1064..1376, y = 0..78px`, visible in `sbs_03_inventory_5a.png`, `live_1376_age4_mage_inv.png`, `live_1376_age7_healer_inv.png`) and behind the Weapon slot sheet (`live_1376_age3_slot_weapon.png`). Add a smooth soft right-edge vignette blend / mirrored bleed extension in `paintBackdrop()` (`src/client/hero-room.js`) so there is ZERO hard cutoff seam when `hallX < 0`.
  2. **Comparison Deck Below Actions & Under-Styled:** In V5, the **Side-by-Side Comparison Deck sits ABOVE the Action Bar** with a header (`SIDE-BY-SIDE COMPARISON · {SLOT}` + status badge `▲ UPGRADE` / `▼ DOWNGRADE` / `= NO CHANGE`), **rarity-framed `52×52px` icon sockets** for both items (currently bare unframed icons float in dark void!), bold **before → after stat projection (`ATK 22 → 24` + green/red delta pill `+2 ATK ▲`)**, and a prominent **forged-gold `EQUIP {SLOT}` primary button** on the right beside secondary `Forge` and `Unequip` buttons (currently all 3 are plain dark slate buttons sitting *above* the deck).
  3. **Bag Grid & Filter Pills:** Filter buttons (`All | Helm | ...`) are tall boxy rectangles without counts (`All (10)`, `Weapon (2)`). Bag cards lack inset rarity-framed icon boxes, rarity pills (`[RELIC]`, `[MASTER]`), and upgrade/downgrade indicators (`▲`/`▼`).
  4. **Left 6-Slot Compact Rail:** Loose floating gold boxes without rarity border colors (only Accessory shows tint) and a detached floating Back button jammed directly above `HELM`. House the 6 sockets inside one unified sleek dark-obsidian vertical glass pill container with per-slot rarity borders matching V5.

#### P1-5. `2A` Hero Selection Framing, Medallion Scale, Growth Bar Colors & Oversized Nameplate (`sbs_01_selection_2a.png`)
- **Observed Differences vs. `v5-02a-selection-knight.png`:**
  1. **Oversized Bottom Nameplate:** Live nameplate stretches `880px` wide across both side columns (`Commander · Knight · Medieval Age` floating in a huge empty bar) instead of V5's compact centered dais pill (`~400–440px` wide).
  2. **Stubby Misaligned Right Codex Card:** Right card floats short and squat mid-right while left card is taller; align both side cards to balanced symmetric heights with `CHOOSE YOUR HERO` flanked by hairline gold rules and larger `88–94px` portrait medallions filling the left roster smoothly.
  3. **Monochrome Short Growth Bars:** In `src/client/main.js:6190`, `maxGrowth = Math.max(1, ...)` makes `35%` fill only 35% of the bar AND all 4 bars use plain yellow-gold instead of V5's 4 distinct stat colors (`ATK` gold `#e7bd60`, `DEF` emerald `#45c97a`, `PWR` violet `#a78bfa`, `KNO` sky blue `#60a5fa`) normalized cleanly against `0.50` so differences read at a glance!
  4. **Card Details:** Uppercase gold serif class heading (`KNIGHT`), explicit `SPECIALTY SPELL` label + larger `42–44px` spell icon, and sleek inline `Original Spell Learning | STANDARD / ORIGINAL` toggle pill instead of a bulky slate button above `ENTER THE VALLEY →`.
  5. **Mobile `825×375` Selection (`live_mobile_825.png`):** Circular portraits are tiny `34px` dots (increase to `42–46px`) and the right card cuts off `KNO`, `Specialty Spell`, and `Starting Army` below the fold (compact vertical rhythm so key codex rows fit cleanly).

#### P1-6. Weapon Slot Sheet Styling (`live_1376_age3_slot_weapon.png`)
- Clicking a Hero Hall equipment slot opens a plain legacy dark text list with a raw wall-of-text hero summary paragraph dumped at the bottom (`Attack 22, Defense 24, Power 3... Accessory: empty`). Style the slot sheet cleanly in the V5 obsidian-gold theme with the equipped item icon + rarity badge + clean action buttons (`Equip/Swap`, `Unequip`, `Open Forge`, `Back`) without dumping raw unformatted text.

#### P1-7. Compact Mobile `825×375` Inventory & Tutorial Layout Tightness (`live_mobile_825.png`)
- At `825×375` Inventory, the tall 48px filter row + action row leaves only ~1.2 bag rows visible above a cramped 63px comparison deck, and the `STEP 1/8 Build a L...` tutorial badge truncates after 9 characters. Compact the mobile Inventory drawer spacing slightly (or fold filter chips cleanly) so at least 2 full bag rows + legible comparison remain clear, and ensure tutorial text doesn't clip to an unreadable stub.

---

### P2 — Minor Polish & Non-Blocking Tracking Notes

1. **P2-1 · Top-Left Brand Crest & Comma-Formatted Resource Numbers (`sbs_01`–`sbs_04`):** Add the forged-gold `brand-crest.webp` medallion beside uppercase serif `AGES OF DOMINION` in the header and format 4-digit resources with thousands commas (`1,480`, `2,640`) matching V5 while preserving existing large-number abbreviations (`12.4K`) and full-integer `aria-label`/`title`.
2. **P2-2 · `hero-barbarian-ancient.png` Weapon Scale:** Ancient Barbarian holds a modest 1-handed wooden hatchet compared to the heroic 2-handed bearded battleaxes of Medieval, Powder, and Mech Barbarian. Optional polish pass if regenerating Ancient/Powder/Mech heroes.
3. **P2-3 · `hero-warlock-mech.png` Neon Saturation:** Mech Warlock's glowing purple armor stripes and floating neon spellbook are slightly higher-saturation sci-fi neon than the grounded painterly `1B` palette of Medieval/Ancient Warlock; toning down the magenta highlight slightly will tighten visual unity.
4. **P2-4 · Locked Medieval Hall Hub Center (`y ≈ 595` vs `582`):** `hall-medieval.webp` is the exact owner-approved V5 Master Studio painting (`702e6446...`). Keep its bytes 100% untouched; visually all 8 Medieval heroes already sit cleanly grounded inside the oval compass medallion at `y = 582` (`sbs_02_hall_3c_4a.png`, `live_all8_ages_part1.png`).
5. **P2-5 · Literal Shadow Alpha Threshold vs. Contact Shadow Pad:** Across all 32 heroes, rows `760..815` have `maxRGB <= 16` (`0` colored prop pixels) while dark contact shadows reach `alpha > 170` even in the 8 locked Medieval files. Keep `four-repairs-20261017.test.mjs` testing non-shadow colored pixels (`maxRGB > 45`) + paired pre-shadow/post-shadow verification; never erase legitimate contact shadows.
6. **P2-6 · Two Missing Pre-V5 Historical QA Fixtures (`npm test` 576/578):** `witness-c-future-age7.json` (`tests/round3-repairs-20261221.test.mjs:104`) and `journey-ledger.mjs` (`tests/round4-closure-20261221.test.mjs:1`) remain absent from the repo and are outside Hero Hall V5 scope; keep reported separately as pre-existing historical fixture blockers (do not fabricate fake checkpoints or delete those tests without owner sign-off).
