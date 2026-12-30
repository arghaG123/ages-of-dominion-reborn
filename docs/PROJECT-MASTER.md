# Ages of Dominion Reborn

**Project master · 27 December 2026 · Incomplete · APK on hold**

**Next action — independent desktop review.** First inventory the missing test fixtures. The implementation AI reported Round 20 repairs, but the owner subsequently deleted the QA directory. No saved report or test count establishes acceptance of the current game. See [current status](#current-status) for the specific cases to recheck.

Use this file for project decisions, requirements, work status and handoff. Start with the relevant section. The numbered IDs let reviewers refer to individual checks without copying a long prompt. The tables specify **required behavior**. Only the status and history sections describe past results.

| Task | Read |
|---|---|
| Understand the game or locate code | [Overview](#overview) · [Architecture](#architecture) |
| Change or verify a feature | [Campaign and gameplay](#campaign-and-gameplay) · [Mechanics](#mechanics) · [Presentation](#presentation) |
| Recover artwork or old instructions | [Assets and recovery](#assets-and-recovery) · [History](#history) |
| Start a session or run locally | [Development rules](#development-rules) · [Build and preview](#build-and-preview) |
| Review or deliver a candidate | [Verification](#verification) · [Current status](#current-status) · [Release](#release) |
| Check a numbered requirement | [Coverage index](#coverage-index) · [96 steps](#implementation-sequence) |

## Overview

One offline, landscape strategy campaign follows a ruler from Stone to Future. The player builds a Kingdom, leads a hero through twelve regions, commands formations in turn-based Tactical battles and defends a gate in real-time Defense. These are three connected modes. Town, Army, Hero, War, Story and the other screens expose the same campaign.

Desktop runs in a local browser. Android packages the same game in a native WebView. Keep all runtime media and rules local. Accounts, cloud saves, servers, store publishing and a standalone desktop executable are outside this scope. No declared or granted Android permissions, including INTERNET and VIBRATE.

## Architecture

Paths start at the project root, `C:\dev\ages-of-dominion-reborn`. JavaScript ES modules, HTML, CSS, SVG and local data provide the game.

| Responsibility | Start here | Invariant |
|---|---|---|
| Launch and UI | [index.html](../index.html), [main.js](../src/client/main.js), `game.css`, `polish.css` | Render committed state. Selection, navigation and resize cannot charge or reroll. |
| Campaign commands | [campaign.js](../src/core/campaign.js), [rules.js](../src/core/rules.js), [mechanics.js](../src/core/mechanics.js), `rng.js` | Core owns legality, seeded results, costs, rewards, elapsed time and persistence. Use the same quote for preview, confirmation and debit. |
| World and movement | `src/core/navigation.js`, `src/data/adventure-{worlds,regions,layouts}.json`, `src/client/adventure-*.js`, `kingdom-view.js`, `projection.js` | The saved layout, rendered world, walkable surfaces and inverse picking must agree. |
| Combat | `src/core/battle.js`, `battlefield-generator.js`, `defense.js`, `challenge.js` | Track setup, active play, resolution, pending settlement and settled return by stable session ID. |
| Presentation | `src/client/actor.js`, `rig.js`, `hero-room.js`, `tactical-ui.js`, `committed-motion.js`, `audio.js` | Motion reflects real events. Losing a frame cannot lose a result. Reduced motion preserves timing of game decisions and outcomes. |
| Saves | `src/core/save.js`, `save-queue.js`, `storage-adapter.js`, `src/client/save-feedback.js` | Preserve identity, revision, backup and durable acknowledgement through cancellation, restart and migration. |
| Data | [runtime tables](../src/data/reference-data.json), [frozen reference](plan/GAME-DATA-REFERENCE.json), [adoption decisions](plan/DATA-ADOPTION-LEDGER.json), [test contract](plan/IMPLEMENTATION-CONTRACT.json) | Keep runtime files and independent test inputs separate. Verify deliberate adaptations before changing expectations. |
| Packaging | [package.json](../package.json), `scripts/build*.mjs`, `android/app/src/main/` | Derive the web payload from source and the asset collector. Verify the same snapshot on both platforms. |

Use stable campaign, entity, plot, session, transaction and reward IDs. At every action test selection → preview → cancel or confirm → outcome → return → reload. Revalidate at confirmation, disclose changed terms and reject double inputs without consuming extra resources, randomness or history.

## Campaign and gameplay

### Kingdom

**G01–G03.** Day 1 starts with Town Hall level 1, seventeen empty building sites, separate Walls level 0, 250 food, 250 wood, 160 stone and 150 gold. Hero sockets start empty. The army has 12 Clubmen and 8 Slingers. Arrow and slow towers are owned. A scenario preview must never silently replace a save.

Provide four repeatable producers and unique Barracks, Workshop, Great Hall and Armory. Select every site by direct tap and through Manage Kingdom. Show owner, level, output, exact costs, shortfall, timer and upgrade eligibility for that instance. A canceled preview is free. One confirmation starts one job and debits once. Completion replaces scaffolds, refreshes rate and hit target and updates open panels without losing focus. For a wait estimate, use the longest deficit divided by its positive production rate, rounded up. Explain absent producers. Test concurrent jobs, upgrades, spending elsewhere and completion while away.

Age index `a` starts at 0. Require Town Hall level `a + 2` and sufficient supplies for the next age. Round each component of `(300 food, 280 wood, 220 stone, 180 gold) × 2.15^(a + 1)`. Future is terminal. Income follows elapsed real time, splitting intervals at construction completions. Apply the cap once even with reversed clocks, multiple jobs or interruptions. A later completed building cannot retroactively produce.

| Age | Offline limit, hours | Milestone paid once (R04) |
|---|---:|---|
| Stone | 8 | 100 gold |
| Bronze | 7 | 250 gold + 150 stone |
| Iron | 6 | 500 gold + 300 stone |
| Medieval | 5 | 1,000 gold + 600 food |
| Gunpowder | 4 | 2,000 gold + 1,000 wood |
| Industrial | 3.5 | 4,000 gold + 2,000 stone |
| Modern | 3 | 10,000 gold + 5,000 stone |
| Future | 3 | 20,000 gold + 10,000 stone |

Keep earned claims available later. Persist payment and receipt together. Pay a historic flag-only milestone only if evidence shows it was unpaid. Never infer a debt from an ambiguous import. Change terrain, workers, transport, structures, new units, towers and default kits with age. Existing items and older formations keep their identities.

### Adventure

**G04.** Normal campaigns start in grasslands. A different starting world is an explicit scenario choice. Keep one regional history per world, with 20 deterministic layouts each. The 240 combinations must preserve versioned anchors, aliases, terrain masks, offers, enemies, fog, captured towns and claim state. Load the selected layout efficiently and check source/geometry hashes. Keep the four shrine effects distinct.

| Order | Region | Shrine | Order | Region | Shrine |
|---:|---|---|---:|---|---|
| 1 | grasslands | Skill | 7 | archipelago | Knowledge |
| 2 | tundra | Wisdom | 8 | mesa-savanna | XP |
| 3 | haunted-marsh | Knowledge | 9 | astral-peaks | Wisdom |
| 4 | desert-volcano | XP | 10 | blood-moon | Knowledge |
| 5 | underworld | Wisdom | 11 | jade-karst | Skill |
| 6 | feywild | Skill | 12 | sunken-jungle | Wisdom |

Plan a costed path, show turn limits, allow cancellation, then commit once. Follow the saved path on foot or mounted across actual bridge decks and landings. Check diagonals, obstacles, water, mountains, terrain and weather. Visible routes, hit tests, zoom, pan and interruption recovery share the same transform. Seal the forward path until the Guardian objective is earned. Require the legal approach to cross. Allow backtracking without resetting movement, rewards or fog. Handle the last region explicitly.

Daily movement is 8 + Logistics + worn movement bonus. Rest uses one move for full mana without food cost or troop healing. End Day restores movement, changes weather and adds half maximum mana up to the cap. It cannot accelerate treasury income. Verify all four cache types, dwelling purchases, shrine lessons, ruins, guards, friendly settlements and hostile towns. Mill, mine and outpost scenery grant no second income or false capture. The revealed enemy pack and its lead figure must match combat. In underworld, blood-moon and sunken-jungle, test hostile-town Defense, failed assault, successful capture, return to the exact site and prevention of repeat capture.

### Tactical

**G05.** Skirmish and Duel use 7 × 10 (70 cells). Verify 18 × 12 (216 cells) using a genuine Adventure guard encounter. Use the encounter's stored board, roster, terrain, weather and legal fielding limits. Support up to eight formations per side in the large scenario. Reserve valid starts at rank zero, accounting for commander, obstructions and occupied cells.

Offer manual placement, reposition, Place all, Begin, Cancel and an explicit automatic start. Tactics opens `1 + rank` allied bands from the bottom on compact boards and left on large boards. Begin initializes initiative exactly once. No early attacks, mana debit or combat RNG. Share legal cells among highlights, Auto, input and validation. Fixed Challenge deployments must be identified.

Show active stack, queue, counts, movement, damage, retaliation, range, obstacles and cast targets. Support Move, Melee, Shoot, Defend, Wait, Cast, flight with legal landing, Auto and confirmed Retreat. Respect speed order, affected-actor durations, morale, luck and First Aid. Remove dead entries immediately. Check the intended effects of extended ranges for ranged roles, Bandit and Drone. Keep the commander spell separate from a normal formation turn.

### Defense and War

**G06–G07.** Use the registered 9 × 15 lane and pads D1–D8, four tower families and five attacker roles. Independently track ownership and placed IDs. Let players inspect, place, lift, reposition and automatically arrange towers, hero and multiple formations before Begin. Reserves neither act nor take damage. Show valid pads, range, threat entry, telegraphs, abilities, progress, speed, pause and gate health. Simulate at 1/60 second steps at both speeds. Resolve immediately even between HUD updates, stop attacks, display zero minimum gate HP and persist pending results. Use identical participant IDs for casualties, survivor XP, rewards and result cards. Include Hero Blast on the final wave.

| War entry | Terms and outcome |
|---|---|
| Campaign Siege | `5 + min(3, a)` waves, difficulty `1 + 0.35a + 0.1 × prior campaign clears`, final boss. Preserve stored wave plans. Count qualifying wins once. |
| Tactical Duel | Persist seeded opponent, power, risk and terms before commitment. For restored scenarios pay rounded `140 × power` gold and `90 × power` food once. Never combine with a generic extra payout. |
| Endless | Extend waves beyond the initial batch. Test ten clean clears followed by natural gate failure, best score, q6 and a worse later run. Retreat is a separate outcome. |
| Skirmish | Offer Tactical and Defense practice. Defense practice uses four waves and difficulty `1 + 0.3a`. Keep losses, spending, XP and rewards isolated. |
| Offline Challenge | Share the descriptor by file and code. Validate integrity, schema, label, scenario and seed. Replay identical commands and compare survivors, outcome and digest. Labels cannot change play. |

## Mechanics

**G08–G09 · Hero and spellbook.** Preserve Knight, Ranger, Warlock, Mage, Paladin, Barbarian, Necromancer and Healer. Show starting army, specialty, growth, XP, Attack, Defense, Power and Knowledge including equipment effects. Maximum mana is ten times Knowledge. Distinguish an earned primary stat point from a secondary offer at level 3. Test choice, decline and reload. Offense, Archery, Armorer, Wisdom, Leadership, Luck, Tactics, Logistics and First Aid each have three ranks. Positive morale gives a 4.2% chance per point, capped at 12.6%, of one immediate extra action per formation per round. No chains.

| Standard unlock | Spell and mana | Required effect for Power P |
|---|---|---|
| Starting | Magic Arrow 5, Bless 5, Haste 6, Cure 6 | Arrow and Cure use 10 + 10P. Bless gives maximum rolls. Verify duration P + 1 and actor-turn counters. |
| Wisdom I | Slow 8, Lightning Bolt 10 | Test counter timing and Bolt at 10 + 25P. |
| Wisdom II | Fireball 14 | 10 + 20P across a legal 3 × 3 area. Rebuild the living queue. |
| Wisdom III | Resurrection 20 | 50P recovery on a living wounded formation. Demonstrate actual lost bodies returned within limits. |

Keep standard progression for existing saves. The separate original-learning option starts with the class spell and Magic Arrow, deduplicated. Offer a seeded, eligible unknown lesson for 200 gold and retain it on cancel or reload. Require known spells and adequate Wisdom. Snapshot at battle start. Distinguish insufficient mana, locked, unknown, previously cast and invalid target. One legal cast per round. A confirmed legal cast on a full-health living ally can spend mana for zero recovery. Canceled and invalid attempts spend nothing.

**G10 · Forge and gear.** Helm, weapon, offhand, armor, boots and accessory support craft, loot, comparison, equip, swap and removal. Preserve IDs, age, stats, compatibility and worn layers. Armory levels 1, 3, 5 and 7 unlock Crude, Fine, Master and Relic. For quality index 0–3 multiply 80 wood, 60 stone and 70 gold by `(a + 1) × (quality + 1)`. Verify all 192 slot/quality/age combinations and ten artifact identities with actual effects. Do not assume an undocumented bag limit.

**G11 · Army and towers.** Three troop roles across eight ages. Barracks gates ordinary recruitment. Formation capacity is 2 + completed Barracks level. One five-unit pack costs one vector, each component rounded after multiplication by `1 + 0.75a`. Stone Clubmen cost 45 food and 10 gold for five. A 12 → 17 reinforcement pays once. At capacity allow legal reinforcement. Match base-rank units by kind, type and current age for ordinary recruitment. Explicit +5 on an older stack or Veteran keeps its age, rank and XP. Creature reinforcement uses base age zero. Dwelling purchases retain their own saved, story-adjusted offer.

Check Wolf, Bandit, Bear, Harpy, Golem, Griffin, Wyvern and Drone, including four flyers. Test rank boundaries at 0, 60, 180, 420 and 900 XP. Tower capacity is 2 + Workshop level. Track same-family purchases by distinct IDs. Deploy owned pieces free. Retrofit older towers to the current age for `(old tier + 1) × (120 wood, 100 stone, 80 gold)`. Preserve ID, XP and rank. Reject a current-tier retrofit.

**G12–G14 · Story, trade and teaching.** Persist the rival and correct speaker, seven chapter decisions and consequences, archive, six quests, eight independent milestone payments and Future conclusion *The Valley We Keep*. Show locks, destinations and claim state. Bronze opens Market. Buy 100 food, wood or stone for 120 gold, or sell 100 for 60 gold. Keep Market independent of plot selection. Anchor teaching to real build, recruit, travel, Tactical and Defense actions. Wrong clicks cannot advance it. Save Skip, Review, interruptions and return. Explain recovery after actual losses.

**G15–G16 · Saving and shared outcomes.** Keep hero, army, wallet, sites, equipment, movement, RNG, pending offers, forces and casualties consistent across modes. Commit each settlement once. Preserve session IDs and resume interrupted encounters before applying rewards. Three manual slots plus autosave, import, export, Continue and backup recovery must preserve real identities. Verify checksums before migration including Adventure v1–v4. Compare before, after and second reload. Never silently overwrite a damaged campaign. Show distinct pending, saved, uncertain and failed states. Keep the latest recoverable candidate and offer export on failure.

## Presentation

Use the [30 landscape targets](../mock/05-generated-landscape-screens-30/) and [owner Adventure comparisons](plan/references/adventure-owner-mocks-20261025/). Match composition, readable hierarchy and realistic or semi-realistic materials. Painted prices, example text, decorative buildings and mock controls do not define gameplay. The original game provides comparison evidence. Review real pixels, input and state together.

| IDs | Screen and visual proof |
|---|---|
| M01, M02 | Panoramic Home, useful Continue and recovery, truthful sparse Stone opening. |
| M03, M04, M05, M06 | Developed Stone, Bronze, Iron and Medieval. M03 dense-city redesign is owner-deferred. Functional dense picking remains required. |
| M07, M08, M09, M10 | Gunpowder, Industrial, Modern and Future each transform the whole inhabited scene. |
| M11, M12, M13 | Region overview, bridge crossing and on-foot arrival. No permanent side column or stretched deck. |
| M14, M15, M16 | Deployment, active combat and result. Keep figures, initiative and every count legible. |
| M17, M18 | Defense placement and live threats, ranges and lanes. |
| M19, M20, M21 | Full-body Hero with three sockets on either side, skill choices and legal grimoire. |
| M22, M23, M24 | Forge with selected item, bag vs worn inventory, Army and recruitment. |
| M25, M26, M27 | Journal, rival, objectives and anchored tutorial. |
| M28, M29, M30 | Settings, save recovery and consistent icon/material vocabulary. |

**U01–U05.** Roaming HUD uses real icons, resource symbols plus amounts, details with names and rates, and at most five primary icons (Kingdom, Adventure, Hero, Army, War). Keep secondary navigation in a menu. Use clear focus, selection, pending and disabled states. Give buttons accessible names, disjoint primary hit targets of at least 48 × 48 CSS px, and insets. Secondary Adventure map objects alone may use 44 × 44. Provide a full-size chooser for dense targets. Aim for essential text ≥12 CSS px. Keep implementation jargon out of player copy. Retain keyboard and touch access, Back, Escape, focus return, independent music and effects settings, reduced motion, Help, Credits and Privacy.

**U06–U11.** Use a sharp terrain family for each age, with registered no-wall, scaffold, built and taller wall states. No broad blur or foreign wall stamps. Walls level 1 use the built state and levels 2+ the taller family, adding 180 gate HP per level. Keep each owned building dynamic. Protect roads, gates, footprint clearance, lighting, contact shadows and foreground occlusion. Apply one transform to art, routes, selectors and inverse picking. Sweep the entire ground footprint through turns, landings and pose extremes. Flight can cross obstacles only with a legal landing. Check all 32 age/scene records. Use four kit eras, coherent Healer anatomy, visible equipment and articulated travel, worker, mount, combat and Defense motion. Check bare, partial, full and inherited gear on all 64 class/age pairs. Inspect the Medieval Paladin shin, both boot contacts and the body without gear.

**Adventure scale.** Preserve the production maps' camera, light and geography. Register any replacement against walkable geometry. Align feet and Y-depth, avoid floating disc markers, misleading props and label clutter. At 1280 × 720 map fit, measure height in CSS pixels. Hero with mount and banner 60–72, enemy 48–60, wyvern 60–70, resource 34–44, chest or item 28–34, shrine 56–76, mill/dwelling/ruin 70–100, gate 72–92, settlement/fort 100–140, town 130–170. Compact view retains at least 60% of intended heights. Test one-second traveler and interaction recognition in each region, four shrine types in grayscale and the actual lead enemy through reload.

## Assets and recovery

The build collector selects runtime files. Keep `assets/` separately backed up because Git ignores it. The last verified split was **679 active files** (914,602,099 bytes) and **3,418 archived files** (4,635,980,137 bytes). Original `mock/` remains. The old `mocks/` junction was removed. Use the singular path in new work.

- Artwork archive on this computer — `E:\ages-of-dominion-reborn-archive\2026-12-27\`. Manifest — `archive-manifest.json`. Recorded SHA-256 — `B8C1B2787C41ED131887BFE0D79AC2A020827100ED1B9C389A8F9FB39A339A36`.
- To recover originals, match the manifest hash, locate the relative path and verify each source file's length and SHA-256. Copy the selected file to the same project-relative path without overwriting newer work. Verify the copy and rerun dependency checks. The archive script already completed. Do not rerun its removal stage.
- Retain [provenance](asset-provenance/), [generation records](plan/image-production/), [reference material](plan/references/) and [regeneration data](maintenance/ASSET-GENERATION-RECIPES-20261024.json). Images and data are separate from this manual.
- The owner permanently removed `qa/` including test inputs, saves and reports. The art and documentation archives cannot restore that evidence. Distinguish original backups, recreated fixtures and new observations in all later work.

## Development rules

Follow the latest specific owner direction and the applicable [repository instructions](../AGENTS.md). This file consolidates working decisions. Dated execution prompts record prior tasks. They do not restart a job or grant fresh access. Use the adopted tables for numbers and the visual targets for presentation. Record any unresolved conflict with the inputs, expected result and reproduction.

The planner documents and independently verifies. The designated implementation AI handles game changes, production art and builds within the authorized stage. Preserve concurrent edits, original assets, evidence and user saves including slot 1. Treat `C:\dev\ages-of-dominion` and `C:\dev\aod-art-src` as read-only references. Author game code independently. Keep credentials, local paths with secrets, signing material, provider payloads and personal profiles out of deliverables. No implicit Git, cleanup, job submission, installation, device or publication action.

**U15 · Paid work.** The desktop review authorizes no spending. For separately authorized work, the last general ceiling is US$100, with the extra $20 scoped to approved fixes. The $15 reserve was released once. Reconcile fresh commitments and unknowns. The historical `style-barbarian-standing-body-v1-a1` timeout stays unknown with $0.50 held and only its specific lock exclusion. Serialize active and ambiguous work with durable locking, reservation before submission, receipts and source provenance. General batches use exactly 30 useful rows. For progressive calls allow at least 20 seconds after completion and at least 60 seconds or longer Retry-After following 429. No filler or blind replay. The 25 October Adventure map art exception allows any generator, no cost check and no fixed batch size or one-batch restriction for that scope only. It creates no new spending authority here.

## Build and preview

Run from the repository root. Node.js ≥24 is declared. The default lossless image path requires Python with Pillow and WebP support. Android additionally uses JDK 21, Android SDK 36, the project Gradle wrapper and a machine-local SDK path. Preserve `package-lock.json`. Development tools may need dependency access during setup. Gameplay stays offline.

| Task | Command | Result |
|---|---|---|
| Inspect dependencies | `node scripts/asset-dependencies.mjs` | Read `files`, `missing` and `unresolvedTemplates`. Presence alone cannot prove correct use. |
| Preview source | `npm run dev -- --port 4173` | Open `http://127.0.0.1:4173/`. For QA use a free isolated port and disposable profile. |
| Build web when authorized | `npm run build` | Recreates `dist/`. Copies the entry and source, verifies lossless WebP derivatives and URL mapping, writes the closure report and checks for external URLs. Serve the output over local HTTP. |
| Package reviewed web **after approval** | `npm run build:apk -- --use-existing-web --keep-intermediates` | Checks existing lossless web build against sources, syncs generated `www/` and runs `assembleRelease`. Retains output for inspection. |

The default APK command rebuilds the web files and removes generated web copies and intermediates after success. Keep a verified snapshot for parity checks. The [Gradle configuration](../android/app/build.gradle) uses minimum API 24 and compile/target 36. The preview ID is `com.agesofdominion.game.reborn.preview`. Preserve `com.agesofdominion.game` for release continuity. The default artifact under `android/app/build/outputs/apk/release/` is **unsigned**. Its date suffix is fixed in configuration. Use hashes to identify an actual build.

## Verification

### Establish a new baseline

Use a unique QA directory, disposable profiles and isolated loopback origins. Check for missing imports, fixed output paths and absent test data before running. Recover from a verified backup where possible. Document independently recreated fixtures, ensure they test the original requirement and leave unsupported historical claims unverified. Never seed on reload, alter a personal profile, grant progress for an ordinary-play claim or weaken a failing test.

Freeze source, asset and runner identities. Record input, expected and observed behavior, action sequence, state deltas, reload, viewport, code hash, raw proof and origin of every subcase. Distinguish live play, imported fixtures, accelerated checks, simulations and visual inspection. Use PASS, FAIL, BLOCKED or UNVERIFIED. A missing, empty, skipped, stale or contradictory result cannot pass. Verify the evaluator with valid controls, then mutate individual observations and recompute hashes. Check both the affected row and a failing process exit. Preserve failures and rerun affected checks plus the full suite after repairs.

For each suite set `EARNED_SCOPE_OUT` to a **new absolute JSON path** and `SAVE_STRESS_QA_DIR` to a **separate new absolute directory**. Review all other fixed writes first. Run each command separately from the root in PowerShell. Change both output paths between runs. Save outputs and exit codes separately.

```powershell
node --test --test-concurrency=4 --test-reporter=spec tests/*.test.mjs
$shared = Get-ChildItem -LiteralPath tests -File -Filter '*.test.mjs' | Where-Object Name -ne 'earned-scope-20261011.test.mjs'
node --test --test-isolation=none --test-reporter=spec $shared.FullName
node --test --test-isolation=none --test-reporter=spec tests/e2e/*.test.mjs
node --test --test-reporter=spec tests/e2e/tier5-adversarial-hardening.test.mjs
node --test --test-reporter=spec tests/audio-background.test.mjs
```

### Connected journeys

Use ordinary visible controls with the same campaign identity for phases A–C. Phase A starts a fresh Mage (Attack/Defense/Power/Knowledge 1/1/2/4 and 40 mana). Build, upgrade, recruit, craft, wear, travel, fight and settle Tactical, return, defend, settle, claim, save, export, restart and Continue. Import a copy separately. Include a genuine loss and recovery. Phase B continues to a shrine, dwelling, multi-day bridge crossing, Guardian, Frostpeak, secondary offer and higher spell. Reach Bronze naturally with a panel open, buy 100 stone, choose Chapter II and check the Iron gate. Phase C continues through every region and age, full roster, wounded-stack recovery, replacement gear, hostile-town capture after a failed or canceled attempt and the final choices. Check ordered transaction prefixes at each checkpoint. Leave any missing segment open.

Phase D uses a separate Healer without the tutorial. Cover manual practice, both practice types, Duel, Siege, Challenge, Endless, retreat, an inferior later score and slot 3 across restart. Use fresh Knights for timing. Use separate runs for original learning, alternative classes and branches. Preserve any later recovered earned witness without overwriting it. An accelerated journey supplements these runs.

| ID | What the evidence must show |
|---|---|
| J01 | No false Continue on an empty origin. Choose a class, check economy, towers, empty gear, tutorial target and reload. |
| J02 | Cancel, confirm, double tap, complete and upgrade. Compare payment, per-plot income, parallel jobs and cap boundaries through reload. |
| J03 | Reject early recruitment, reinforce a selected ID, fill capacity, cancel disband and track identity into combat. |
| J04 | Reject Hall/funds shortfall. Cancel then advance. Check actual unlocks, workers, terrain, new roster and inherited items after reload. |
| J05 | Cancel with position, fog and moves unchanged. Commit, cross the bridge, resize mid-travel and check inverse picking and saved cost. |
| J06 | Reach a site, persist an offer, claim once, fight the saved guard, reload pending and return to the correct cell. |
| J07 | Select by scene and list. Exercise every manual Tactical action, legal flight, morale, invalid actions, queue and mana across reload. |
| J08 | Trap focus in Retreat. Block pointer and programmatic escape. Test Cancel, Escape, Back, focus restoration, confirmation, victory, defeat, Auto and repeated settlement. |
| J09 | Inspect range. Cancel purchase and retrofit, complete a retrofit, reject illegal pads, deploy free, resume paused/running at both speeds, blast and settle. |
| J10 | Finish all War entries. Replay a real descriptor file and pasted code. Reject malformed variants without writes. Verify clean waves, natural Endless loss, best retention, q6 once and voluntary retreat separately. |
| J11 | Earn a craft. Preview, cancel, compare, equip, swap and remove. Verify gear IDs, body pixels, artifacts, stats and reload. |
| J12 | Earn and spend a point independently of an offer. Reach Wisdom III. Record target ID, count, top HP, unit stats, restored bodies, mana, settlement and reload. |
| J13 | Reload a dwelling, pay once, field the creature and follow survivor ID, XP and rank back to Army. Exercise all eight species. |
| J14 | Verify rival, locks, seven decisions and effects, six quests, eight milestone payments, repeat rejection and Future conclusion. |
| J15 | Show Stone lock, Bronze unlock, preview/cancel, insufficient funds, buy, sale, focus return, exact net amounts and reload. |
| J16 | Use three distinct private slots plus autosave. Restart, load each, import/export, cancel replacement, fail and recover. Confirm the correct Continue target. |
| J17 | Check music, sound effects, slider persistence, reduced motion, tutorial Skip/Review, long errors, focus and portrait rotation back to unchanged landscape. |
| J18 | Decode the ordered A–C export chain. Compare campaign, hero, roster, gear, route, losses, resources, story, revisions and transactions through shutdown and relaunch. |

### Additional acceptance checks

- **Combat boundaries.** Verify the damage roll at 60 and 61 attackers, base and rank rounding, and each saved bonus turn. Check control, splash, aura, interception, archer range, sapper warning, shaman support and boss behavior. Gate HP starts at 400 + 180 × wall level + 60 × age index. Award early-call gold once per eligible wave. When Hero Blast kills the final attacker, verify immediate resolution without an extra tick, exact mana and all participant XP including fallen towers. Resurrection must increase the living formation's count without exceeding its original capacity. Reject a fully dead target.
- **Audio lifecycle.** Compare isolated and shared-process tests for leaked state, listeners, timers and audio contexts. Exercise mute, rapid toggling, background, focus and repeated resume with one motif timer. Actual listening remains a separate check.
- **Presentation.** Exact CSS sizes 825 × 375, 933 × 424, 1180 × 820 and 1280 × 720. Add 826 × 375 and 1376 × 768 for regressions. Record DPR, safe insets, zoom and panel state. Check ≥80% meaningful Kingdom world with inspector closed and separately ≥80% useful Adventure world at 826 × 375. Subtract overlapping occluders only once. Report contextual panels separately. Test pointer, keyboard, touch, focus, resize, rotation, text contrast, hit ownership, motion and clipping.
- **Visual evidence.** Inspect 128 age/screen views (Kingdom, Hero, Army and Defense preparation), 48 Adventure overviews, close views in every region, all 24 troop roles, 32 class/kit pairs, M01–M30 and before/after transitions. Include travel, spells, attacks, Siege resolution, gear, progression and recovery videos. Check actual pictures side by side, including grasslands, tundra, desert-volcano, underworld, haunted-marsh and sunken-jungle. Record human recognition and listening separately.
- **Storage.** Run 10,000 commands plus large saves, blocked storage, quota, fallback, corruption of live and backup, unsupported imports, stale two-tab writers, same-head races, replacement mid-save, lower-revision import, transaction abort after request success, failed readback, timeout and late reply. Validate epoch, campaign ID, revision and checksum against durable state before retry. Verify migration restart, all slots, view, settings and recoverable bytes. Compare rejected imports against matched elapsed-time controls including both sides of one second.
- **Balance and data.** Independently compare 20 source tables, 24 troop quotes, 32 tower prices, seven gates, every cap below/at/above, spell, rank, skill, creature, loot and branch effects. Test all eight terrain and seven weather types. Sample seeded starter, developed, strong, at-capacity and recovering armies across ages. Record seeds, rebuilding time, first-turn reach, losses, wins, late loot usefulness and recovery.
- **Performance.** Measure at least five cold profiles and five saved reopens, warm returns, first transition and all-regions saves. Report median, worst, long tasks, hardware and cache state. Time to accepted route preview, aiming for two seconds cold and half a second warm. Keep normal timeouts. Check no page errors, missing media or external runtime requests.
- **Reporting.** One navigable report, assertion ledger and linked raw observations with matching source and evidence manifests. Include root cause, repair, before/after and risks. Verify links and the evaluator itself. Keep technical checks, visual judgment, human recognition, listening and approval distinct.

## Current status

| Area | Evidence and next decision |
|---|---|
| Implementation | Round 20 repairs were reported on 27 December. The earlier five suite totals and visual review claims are historical. No independent sign-off survives locally. |
| Desktop | Re-establish the baseline. Inspect the eight reported secondary plot touch warnings at 375 px height. Replay the age 3 Knight Duel, seed 444, including all six formation counts and the 15 label. Check actual guards on 216 cells and both combat phases. Inspect the Medieval Paladin shin and boot contacts. |
| QA | The owner deleted 29,565 QA files including test imports, saved witnesses and verification media. Find remaining dependencies before claiming a complete run. Historical Mage Day 369, revision 135268, 63 exports and 4,339 transactions, and Healer best 13 are recovery clues only. Do not fabricate a missing chain. |
| Storage | The artwork archive was verified during cleanup. Generated web output, previous delivered APK, output, scratch and the mocks junction were removed. Documentation was consolidated and the previous text preserved. |
| Acceptance | Independent desktop, visual, human listening and recognition, native, physical device and owner checks remain open. No fresh game test or build accompanied this documentation change. |
| Hero Hall V5 | Repair is underway in the working tree. Inventory action safety and selection/codex layout have code and regression coverage, with 66/66 targeted tests passing. Full suite, all-age art corrections and live visual verification remain open. APK and owner acceptance remain on hold. |

At handoff, update this table first. Keep `CURRENT-STATUS.md`, `docs/SESSION-HANDOFF.md` and `docs/BUILD-PROGRESS.md` as short dated pointers. Report changes, evidence and open risks in one place. Preserve missing or blocked rows and name the precise next action.

## Release

1. **U12 · Desktop.** Finish and independently verify the complete game against the same reviewed source and artwork. Include all applicable play, visual, performance, recovery and offline checks. Any unsupported required assertion keeps the product incomplete. No checkpoint APK.
2. **U13 · Package.** Only after desktop approval freeze web, native source, config and assets. Build and verify the exact preview snapshot. Check dynamic media, web file parity, native manifest, DEX, application IDs, zero permissions, CRC, size, SHA-256 and the delivered bytes. Recheck changed inputs after repairs.
3. **U14 · Device and owner.** On the later authorized device stage, verify the isolated preview ID and signature before installation. Protect existing apps and saves. Check installed permissions, offline cold start, cutouts, dialogs, native import/export and cancel, Back, rotation, background/resume, process death, storage, audio, motion, touch, frame pacing and memory. Repair and rerun affected checks before owner review.
4. **U16 · Sign-off.** Record independent findings, package identity, device and OS, actual outcomes and owner decision separately. No automatic approval from a successful build or a high test count.

## History

| Date in 2026 | Decision to carry forward |
|---|---|
| 3 October | Landscape throughout. Use original implementation, adopted rules, local assets and isolated preview identity. |
| 9–18 October | Preserve image provenance, liability history and source geometry. Positive morale settled. Mobile HUD and Kingdom rules added. Desktop review precedes packaging. |
| 23–25 October | M03 dense-city work deferred. Preserve the twelve regional designs. Prioritize readable, interactive Adventure maps and correct travel. |
| 14–27 December | Restore meaningful player choices and verify through real play. Round 20 reported. QA history then deleted. Extra artwork moved to E: and project documents consolidated. |

**Recover a document.** [Original project documents](archive/historical-documents.zip) contains the pre-consolidation texts under their original paths and `SHA256SUMS.txt`. [Earlier cleanup history](HISTORY-2026-12-27.zip) retains the older 80-file snapshot, including unabridged logs. Extract to a separate directory, check the required entry's SHA-256 and compare with current content before restoring. Never run old maintenance scripts as part of reading history. Neither ZIP contains the deleted QA directory.

Use this master for day-to-day decisions. When exact historical wording, test procedures or an unresolved edge case matters, look up the original by filename in the ZIP. The detailed checks remain in scope subject to later owner corrections.

| Subject | Original under `docs/plan/` unless specified |
|---|---|
| Scope and exceptions | `MASTER-PLAN.md`, `FULL-IMPLEMENTATION-SPEC.md`, `REQUIREMENTS-TRACEABILITY.md`, `SOURCE-EQUATIONS-ADDENDUM-2026-10-03.md` |
| Mock recipes and semantic corrections | `MOCK-LED-IMPLEMENTATION-SOLUTIONS-MANUAL-2026-10-16.md` §§0, 6–10 and `MOCK-ADOPTION-PRIORITIES-AND-BOUNDED-REPAIR-2026-10-23.md` |
| Owner release and Adventure | `OWNER-MOBILE-GAME-UI-KINGDOM-AND-RELEASE-GATES-2026-10-17.md`, `ADVENTURE-CURRENT-EXECUTOR-CHECKLIST-2026-10-24.md`, `ADVENTURE-MAP-ART-GENERATION-PROMPT-2026-10-25.txt` |
| Comparative play and specific controls | `ONE-PRO-PLAYTEST-REPAIR-AND-VERIFICATION-2026-12-14.txt` §§2–7, `ONE-PRO-ROUND-10-CLOSURE-2026-12-23.txt` §§3–6, `ROUND-19-FINAL-DESKTOP-ASSIGNMENT-2026-12-26.txt` |
| Original sequence, native and artwork recovery | `ONE-COMPLETE-EXECUTOR-CONTINUATION-2026-10-16.txt`, `docs/PHYSICAL-DEVICE-VERIFICATION-CHECKLIST.md`, `docs/ASSET-ARCHIVE-2026-12-27.md` |

### Archive checksums

To verify restored documents, use these SHA-256 values. The newer archive's `INDEX.tsv` identifies the disposition of all 219 original texts. The 106 marked “archive only” can be read directly from the ZIP. Thirteen former entry points now link here. The other originals remain available for repository instructions, historical dependencies and tools.

| ZIP | SHA-256 |
|---|---|
| `archive/historical-documents.zip` | `8c3025c17c8d5f56a91b6cbee542243ffd215924f51b92e3963493323b0994ea` |
| `HISTORY-2026-12-27.zip` | `7bdf746d4d49664815463eab05e489012a766356b88c352f2155b49716530523` |

## Coverage index

### Feature and interface contracts

| Game contract | Check | Owner contract | Check |
|---|---|---|---|
| G01 | All eight ages and retained item identities | U01 | Resource symbols, values and details |
| G02 | Sparse start and income | U02 | Real control assets and semantic states |
| G03 | Construction, facilities and age gates | U03 | Compact navigation and separate touch targets |
| G04 | Adventure navigation and site persistence | U04 | Layout specific to each screen |
| G05 | Tactical deployment and battle rules | U05 | Player-facing language |
| G06 | Defense simulation and placement | U06 | Registered wall family in every age |
| G07 | Five War options and consequences | U07 | Sharp terrain and plot detail |
| G08 | Hero identity, growth and class effects | U08 | Measured source geometry and asset repair |
| G09 | Skill ranks and spell legality | U09 | Shared transforms, depth and occlusion |
| G10 | Equipment, bag, crafting and artifacts | U10 | Actual placement and selection |
| G11 | Army and creature continuity | U11 | Fully developed eight-age world |
| G12 | Story, rival, quests and milestones | U12 | Independent desktop review |
| G13 | Market and costs | U13 | Frozen web and native package parity |
| G14 | Action-bound tutorial | U14 | Physical device checks and owner review |
| G15 | Saves, failure recovery and settings | U15 | Authority, preservation and budget |
| G16 | Shared consequences and settlement | U16 | Evidence for every required outcome |

### December regression list

| ID | Required observation |
|---|---|
| F01 | First Adventure entry and save reopen accept real input within the measured timing run. |
| F02 | Siege defeat becomes visible without resize, including a paused wave 2 resumed at 2×. Remove stale controls, clamp HP and settle once. |
| F03 | Open construction, production and age panels update prices, labels and click handlers without losing scroll or focus. |
| F04 | Deployment rank changes legal cells and tactical advantage on both boards. |
| F05 | Five units cost one scaled pack. Show quote, debit and reload for all roles. |
| F06 | Hero → Skills → Spellbook → Close restores Hero, including after an Army round trip. |
| F07 | Every objective title, progress value and Claim action remains readable and reachable. |
| F08 | Market never shows or executes the previous plot action. Keep construction intact. |
| F09 | Tutorial follows meaningful actions. Show real loss causes and unavailable reasons, including insufficient Blast mana. |
| F10 | Hero body, gear, class, identity, stats, speaker and chapter agree after each change. |
| F11 | Distinguish each named troop at playing size across recruitment, Army, deployment and combat. Check Bone Crusher, Charioteer with team and rider, War Elephant, Siege Knight, Cannon Crew, Steam Walker, tracked Battle Tank and Hover Tank against each stack’s own age. |
| R01 | Select, reinforce and manage distinct formations without losing rank, age or identity. |
| R02 | Complete Defense training with no campaign effects. |
| R03 | Place and reserve owned pieces freely before waves. Check occupation, upgrades, losses and all participants' XP. |
| R04 | Pay each of the eight milestone rewards once, including delayed and interrupted claims. |
| R05 | Preserve standard progression and verify separate original spell discovery. |
| R06 | Test seeded Duel variety, campaign scaling, recovery after losses and persistent exploration. |

Cover the sixteen comparisons through opening economy, facilities, advancement, recruitment, growth, spells, equipment, exploration, battlefield, Tactical choices, Defense, War, story, rewards, Market and persistence. Evaluate ten perspectives through time to input, time to rebuild, city ownership, two-day navigation, deployment advantage, spell acquisition, defending with multiple pieces, visible collecting, lasting choices and compact quest use. Record these as evaluation perspectives.

### Owner concerns

| ID | Evidence | ID | Evidence |
|---|---|---|---|
| OC01 | Whole game appearance | OC10 | Connected Adventure |
| OC02 | Sparse opening | OC11 | Full Tactical control |
| OC03 | Real wall states | OC12 | Defense and all War entries |
| OC04 | Registered physical scenes | OC13 | Economy and progression |
| OC05 | Coherent art style | OC14 | Supporting screens |
| OC06 | Complete Healer | OC15 | Story, goals and teaching |
| OC07 | All class and kit pairings | OC16 | Durable saves and recovery |
| OC08 | Six functional worn slots | OC17 | Accessibility and offline Android integrity |
| OC09 | Role and mount animation | OC18 | Whole campaign through delivery |

## Implementation sequence

Use the original step numbers for traceability. Each step describes an outcome to verify where applicable. The release order above governs steps 90–96. Prior spending, Git, packaging and device assignments do not carry over as permission.

### Phase A - establish an honest baseline

1. Record the supplied revision identity and known local changes. Respect the current Git restrictions.
2. Read the authoritative inputs and resolve dated instruction precedence.
3. Record the actual installed runtime/build tool versions.
4. Capture the current source/asset hashes needed for audit comparisons.
5. Run the existing regression suite with evidence redirected away from prior reports.
6. Populate the complete requirement matrix with current evidence and remaining work.
7. Mark invalid scene/visual/rig completion claims as rejected historical evidence in the current status record.
8. Map all 30 reference compositions to measured subject/UI regions, actual runtime states and required interactions.

### Phase B - define and implement coherent interaction/navigation

9. Inventory every existing visible control and its actual command or navigation consumer.
10. Specify a state-transition table for entry, selection, preview, confirmation, outcome and return of every feature.
11. Implement the compact roaming navigation contract using existing routing primitives where adequate.
12. Implement the secondary menu and contextual Back/Close behavior.
13. Implement shared selection feedback for actual world objects and entities.
14. Implement a contextual inspector/action surface tied to the current selection.
15. Implement the modal focus/input boundary for confirmations and destructive choices.
16. Implement clear loading, unavailable and failure feedback for command execution.
17. Verify a real plot-to-build-to-completion-to-inspect-to-return journey through the new interaction pattern.
18. Remove obsolete duplicate section controls after their replacement journeys work.

### Phase C - register all physical scenes and art dependencies

19. Resolve the actual terrain consumer for each of the 32 age/scene combinations.
20. Measure source-specific roads, banks, decks, obstacles, site approaches and usable ground.
21. Correct the per-source art/registration defects using reviewed local material where sufficient.
22. Identify any remaining source gaps and the permitted repair route. Check authority before submitting a request.
23. Integrate only accepted repaired sources with truthful hashes and provenance.
24. Replace unconditional scene PASS logic with assertions computed from the actual runtime source and trace.
25. Align terrain, objects, selectors, routes and inverse picking through the shared scene transforms.
26. Verify all 32 scene records with boundary/path/clearance assertions and visual overlays.
27. Verify every active building/prop silhouette, alpha edge, footprint, era and ground contact at intended size.

### Phase D - finish class art, equipment and real motion

28. Verify a complete, coherent Healer and provenance for all body components. Repair any reproduced defects.
29. Complete the eight-class/four-kit-era appearance matrix using legitimate reusable components.
30. Complete period/role-correct art for troops, creatures, attackers, towers, workers and transport.
31. Define measured body/gear/mount attachment points for each active rig family.
32. Integrate all six equipment slots into visible, class-compatible worn appearance.
33. Connect the reviewed articulated humanoid parts to actual world rendering.
34. Connect reviewed mount/vehicle parts to actual travel rendering.
35. Implement the required action clips for each applicable role.
36. Drive Tactical acting/attack feedback from the real queue/action contract instead of nonexistent `battle.active`.
37. Drive Defense/work/travel motion from real committed simulation events.
38. Implement reduced-motion variants without changing simulation outcomes.
39. Inspect motion/contact extremes and interruption/reload behavior for every active rig family.

### Phase E - complete Kingdom and Adventure as playable places

40. Complete the sparse Day 1 composition and every plot's direct build interaction.
41. Complete constructed-building inspection and upgrade feedback.
42. Complete Town Hall age progression and separate Walls interaction.
43. Complete facility-based recruitment, workshop and Armory entry flows.
44. Complete the eight-age settlement composition and coherent environment changes.
45. Complete actual site/pickup/guard presentation on Adventure terrain.
46. Complete route preview and explicit legal travel confirmation.
47. Complete visible foot/mount traversal to the committed destination.
48. Complete contextual site outcomes with saved offers, fog and once-only rewards.
49. Complete guard-to-Tactical-to-original-site and town-return transitions.
50. Complete rest/day/weather/mana and offline-resume feedback using adopted rules.

### Phase F - complete Tactical, Defense and War journeys

51. Complete Tactical roster placement and legal deployment presentation.
52. Complete active-stack/initiative visualization with actual engine ordering.
53. Complete direct battlefield target selection for movement, melee, shooting and spells.
54. Complete action-specific previews and visible combat feedback.
55. Complete Defend/Wait/Auto/Retreat interaction states and return behavior.
56. Complete the composed battle result screen from persisted actual outcomes.
57. Complete Defense pad/tower/range inspection and selection.
58. Complete roster/hero deployment and preparation purchase/retrofit flows.
59. Complete visible role-specific Defense threats, telegraphs, projectiles and effects.
60. Complete Defense ability targeting, wave controls and pause/speed presentation.
61. Complete Defense result and campaign-return presentation.
62. Complete setup and consequence labeling for all five War options.
63. Verify practice isolation and deterministic offline Challenge journeys.
64. Verify once-only settlement and saved active sessions across all combat modes.

### Phase G - complete supporting experiences and the unified design

65. Complete the dominant full-body Hero chamber and contextual equipment comparison.
66. Complete the designed skill progression interface with actual point spending.
67. Complete the spellbook and legal cast-selection interface.
68. Complete the Forge workshop, selected-item presentation and craft result flow.
69. Complete the carried/equipped inventory interface and compatibility feedback.
70. Complete Army recruitment/codex/capacity/rank presentation.
71. Complete the contextual Market transaction sheet.
72. Complete Story/rival/branch/Future journal presentation.
73. Complete quest/milestone progress, real destinations and once-only claims.
74. Complete the target-anchored tutorial and saved skip/review behavior.
75. Complete functional Settings/audio/reduced-motion/Help/Credits/Privacy surfaces.
76. Complete save slots, file flows and recovery presentation.
77. Complete Home composition and new-campaign/replacement/continue flows.
78. Apply the coherent icon/material/control-state design system to all remaining surfaces.
79. Adapt every screen to the four landscape sizes using readable screen-space layouts.

### Phase H - verify the complete desktop game

80. Add targeted regression coverage for new command boundaries, navigation, queue-driven feedback and save compatibility.
81. Run the complete current regression suite.
82. Execute J01–J18 through ordinary visible controls and record each required subcase.
83. Execute the full responsive state/viewport matrix with asserted actual views and state identities.
84. Capture actual motion evidence for travel, combat, work and mount contact.
85. Compare every required runtime composition with its reference at native and intended phone size.
86. Measure real hit ownership, clipping, contrast, text sizes and focus behavior.
87. Profile representative dense desktop scenes with declared hardware and scenario parameters.
88. Repair failures found by the complete desktop review.
89. Rerun affected checks after the repairs.

### Phase I - package after independent desktop approval

90. Obtain independent desktop approval before building final web output from frozen source and art.
91. Build the preview APK from that exact web output.
92. Verify package closure, file hashes, CRC, application ID and zero permissions against the final artifact.
93. Record package size and runtime asset usage without deleting protected evidence or source material.
94. Update all requirement gates and status/handoff/build documents with current evidence.
95. Deliver the reviewed comparison gallery, journey results, source snapshot and verified package record.
96. Prepare the later physical-device checklist with native file/dialog/lifecycle/input/audio/performance cases.
