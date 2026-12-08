# Adventure repair checklist — current handoff, 24 October 2026

**This is the single handoff for the other implementation AI.** Status: **INCOMPLETE.** Live pixels, painted-terrain clearance, and player acceptance stay open. A passing test count is not completion.

`CURRENT-STATUS.md`, `docs/SESSION-HANDOFF.md`, `docs/BUILD-PROGRESS.md`, `docs/plan/README.md`, and `docs/plan/ONE-ADVENTURE-GAME-SPECIFIC-EXECUTOR-PROMPT-2026-10-24.txt` name this file as the only current Adventure handoff. A01–A10 and any live-visual-only status in those older banners are historical.

`ADVENTURE-CORE-REPAIR-CHECKLIST-2026-10-24.md` still contains the older absence list and unchecked A01–A10 boxes. Those findings are historical. C01–C07 were repaired afterward; read `ADVENTURE-REPAIR-IMPLEMENTATION-VERIFICATION-2026-10-24.md` for that repair record. Do not rebuild working commands from the older absence list.

Scope stays one shared Kingdom, hero, army, and four-resource economy. Keep existing saves, ages, skills, spells, Tactical combat, and Tower Defense. The twelve production paintings stay the runtime terrain. The twelve files in `assets/mocks/owner-approved-vast-adventure-maps-20261020/` are look-and-composition targets. Their README still says they are the selectable campaign maps; that sentence is historical. `campaignMapImage()` selects `productionMapFile` only when geometry version 4 and the source hash agree.

## Already present — leave these in place

Fresh read of `src/core/campaign.js`, `src/core/navigation.js`, `src/data/adventure-regions.json`, `src/data/adventure-worlds.json`, `src/client/main.js`, `src/client/projection.js`, `src/client/motion.js`, `src/client/screen-presentation.js`, `src/client/game.css`, and `src/client/polish.css` on 24 October 2026.

| Owner concern | What the source already does | Where |
| --- | --- | --- |
| Next map after the current region | `newCampaign()` defaults to `DEFAULT_ADVENTURE_WORLD_ID` (`grasslands`). New Campaign calls `freshCampaign(DEFAULT_ADVENTURE_WORLD_ID)`. `TRAVEL_REGION` moves only to `nextRegionId` or `prevRegionId`, requires the exit cell when going forward, requires `regionExitUnlocked()`, keeps the same resources, hero, and army, and does not refill movement. The chain is grasslands → tundra → haunted-marsh → desert-volcano → underworld → feywild → archipelago → mesa-savanna → astral-peaks → blood-moon → jade-karst → sunken-jungle (`nextRegionId: null`). Backtracking lands on the previous exit approach and restores that region's saved progress. | `regionExitUnlocked`, `TRAVEL_REGION`, `startNormalNewCampaign` |
| Typed shrines | Each region has one shrine type: skill, spell, kno, or xp. `applyAdventureShrine()` rejects the wrong command. Spell study raises Wisdom and keeps the existing rank rule (`spell.lv <= 1 + Wisdom`). Knowledge writes `hero.shrineBonus.kno` and `shrineGrantSources`, and the level-point invariant stays on `hero.bonus`. XP uses `grantHeroXp`. A visited shrine cannot be claimed again. | `applyAdventureShrine`, `claimedKnowledge` |
| Defense from a settlement | `START_ADVENTURE_DEFENSE` accepts only the current region's hostile `town`, at its approach, with no pending guard and no prior capture. The session stores `adventureOrigin`. `settleDefense()` captures that site once on a player win. | `adventureDefenseSite`, `START_ADVENTURE_DEFENSE` |
| Camera math | `#stage` is `position: absolute; inset: 0`. On Adventure, `adventureCamera()` cover-fills the stage, follows the hero, and clamps zoom to 1–3. `sourceFromPointer()` uses that same fit. Zoom-out, follow, and zoom-in medallions exist. | `adventureCamera`, `measureFrame`, `paintAdventureCameraControls`, `#stage` |
| Secondary step controls | Four direction buttons sit inside `<details class="adventure-secondary-navigation">`, summary text "Manual navigation & places". They call `routeTo` one cell at a time. They are not the default closed-panel control. | `adventure()` travel block, `.adventure-travel-direction` |
| Legal route command | `routeTo` / `stepCost` refuse blocked cells, unbridged water and cliff masks, blocked diagonals, and a route that crosses an unresolved guard. `MOVE` charges `route.cost` and stores `lastTravel`. `travelSample()` walks the accepted cell list. | `navigation.js`, `MOVE`, `travelSample` |
| Some world clicks | An open cell click previews a route. Discovered sites and visited caches/guards preview a route. The confirm-route dock medallion sends `MOVE`. | `adventure()`, `paintAdventureSites`, `paintAdventureAnchor` |

A command probe on seed `123456789`, layout from `adventureGeometryForWorld`, showed all twelve exits are open and reachable from the hero start **without** stepping on the required guard. `routeTo` skips a guard unless that guard cell is the destination, so a side path counts as a legal route. That probe is geometry evidence. It is not a live screenshot.

## Ordered open work

Do these in order. Each pass condition is the check the implementing AI must meet. Shared campaign state stays one Kingdom, one hero, one army, and the existing Food / Wood / Stone / Gold wallet.

### 1. Earned exit, with the path actually closed until the required action is done

The forward command exists. Two player-facing holes remain.

- The campaign gate still offers World preview. `campaignMapSelect()` tells the player: "Choose one of the 12 clean continental maps. The selected world stays with this campaign through all eight ages." `startSelectedCampaignWorld()` replaces the save with `freshCampaign(chosenId)`. That screen is a scenario shortcut, and the sentence is false: `TRAVEL_REGION` can leave the chosen world.
- On every world the required objective is a single guard, and that guard does not sit on the only route to the exit. The player can stand on the exit while the guardian is alive. `TRAVEL_REGION` then rejects with "Required regional objectives not met", but the path itself is already clear.

Work:

- [ ] Keep New Campaign on `DEFAULT_ADVENTURE_WORLD_ID`. Relabel World preview as an optional scenario start. Remove the sentence that says the chosen world lasts for all eight ages. A scenario start may still call `newCampaign` with an explicit world id; the journey from that world still uses `TRAVEL_REGION`.
- [ ] Keep the authored `nextRegionId` chain. On seed `123456789` the floored hero anchor and `region.entrance` are the same cell on all twelve worlds. Seeded layouts relocate `guard-ruin` and `guard-mine`; they do not move the hero cell, and the exit cell stays fixed. A mask edited only for layout 0 opens a bypass on the other layouts. Keep the required guard on the exit chokepoint in every layout, or stop relocating that required guard and block every other approach to the exit. `routeTo` never walks through a guard cell unless that cell is the destination, and `adventureMap()` always marks guard anchors as guards. The preview map is the one that deletes `resolvedGuards` first, which is what `adventure()` does before `routeTo`. While the required guard is still in that map, `routeTo` from the start to the exit throws `No legal route`. After the client deletes that key, `routeTo` reaches the exit. On the command side, `MOVE` throws `Unresolved guard` if the path steps on that cell and then continues, and `MOVE` reaches the exit after the key is in `resolvedGuards`. Optional caches, shrines, recruitment, and the mill/mine claims stay optional and must not be added to `requiredObjectives`.
- [ ] Hostile capture stays optional except where a region's `requiredObjectives` already says `capture`. Today none of them do. Do not add a capture requirement unless a world has no other way to express "the path is clear".
- [ ] The exit object is already drawn from `ADVENTURE_SITE_ART.exit`. When the hero is on the exit approach and `regionExitUnlocked` is true, the Travel action must be visible on the scene edge while the choices panel is closed. The sealed state must name the missing guardian. The last region keeps the existing journey-complete copy and must not call `TRAVEL_REGION`.

Pass: a fresh New Campaign has `adventureWorldId === "grasslands"`. On the preview map, `routeTo` from the hero cell to exit `[1,3]` throws `No legal route` while `guard-ruin` is unresolved, and succeeds after that guard key is deleted the way `adventure()` deletes `resolvedGuards`. `MOVE` through that cell to the exit throws `Unresolved guard` before the fight and succeeds after `resolvedGuards` contains it. `TRAVEL_REGION` to `tundra` then changes `adventureWorldId`, leaves `resources`, `hero.id`, `army` ids, and Kingdom plots unchanged, and does not increase `adventure.moves`. Reload shows Tundra, and the Grasslands archive still has the resolved guard and any collected cache ids. Repeat that chokepoint for the other eleven required guards. A command test is the state pass. A screenshot of the sealed gate and of arrival in the next painting is the visual pass, and it stays open until those captures exist.

### 2. Make the adventure painting fill the landscape stage

`adventureCamera()` already cover-fills `#stage`. `#panel.open` covers that painting, and opening Travel and sites is what makes the map look like a panel beside a form. `fitScene()` also sets the world SVG `preserveAspectRatio` to `none`, and a crossing focus replaces the viewBox while the frame stays the full source size.

- [ ] With the choices panel closed, capture Adventure at 825×375, 933×424, and 1280×720. Terrain pixels must reach all four edges of `#stage`. Header, resource strip, minimap, hero card, and icon tray may overlay the painting; they must not leave empty gutters or squeeze the map into a column.
- [ ] If a capture shows gutters, a stretched crossing, or a permanent side column, repair that presentation. Keep `adventureCamera`, `sourceFromPointer`, and the zoom medallions. Fix the viewBox / `preserveAspectRatio` pairing if the crossing close-up is distorted.
- [ ] Add a region overview that frames the navigable cells. Overview must not mark blocked painting as walkable and must not stretch the raster. Follow-hero returns to the same world coordinates.

Pass: the three captures exist, and a click recorded through `sourceFromPointer` hits the cell under the pointer at each size. Camera-function tests do not close this item. Player acceptance of the captures stays open.

### 3. Put the existing actions on the map

Commands for pickups, guards, hostile towns, home return, dwellings, and typed shrines already exist. The player cannot see or use most of them as world objects.

`visibleAdventureAnchors()` draws a cache or guard only after its cell is already in `visited`. `paintAdventureSites()` draws a sprite only when `representation === "runtime-object"`. On seed `123456789` every town, ruin, mine, dwelling (except blood-moon dwelling), and shrine is `painted-landmark`: a transparent hotspot and a label after discovery, no live object. Seven worlds stamp the mill as `runtime-object` on top of the painting. Arrival buttons (Collect, Study, Assault, Travel, Rest, End day) are appended to `#choices`, which stays hidden until the panel opens.

The same six site ids are on every world: `town`, `ruin`, `mill`, `mine`, `dwelling`, `shrine`. Grasslands town is the home Kingdom. Hostile towns are underworld (Abyssal Stronghold), blood-moon (Crimson Fortress), and sunken-jungle (Ziggurat Temple Citadel). Friendly towns elsewhere are visits. There is no separate village or camp id.

`CLAIM_ADVENTURE_SITE` still pays food at the mill and gold at the mine, then marks the site captured. Those are one-shot resource buildings. Kingdom production is already the economy. Loose food, wood, stone, and gold caches are the exploration pickups and should remain one-shot.

- [ ] Draw a discovered cache, guard, shrine, settlement, and exit when the hero can see the approach, before the hero stands on the cell. Clicking it previews `routeTo` to that approach. Standing on it shows one scene-edge action and runs the existing command: `CLAIM_ADVENTURE_CACHE`, `BEGIN_ENCOUNTER`, `RETURN_TOWN`, `START_ADVENTURE_DEFENSE`, `OFFER_DWELLING` / `CLAIM_DWELLING`, or the matching shrine command. The choices panel can stay closed for that action.
- [ ] Stop mill and mine resource payouts. Remove their `runtime-object` stamps where the painting already shows the building. Do not add passive income, and do not leave a capture flag behind for a payout that no longer exists. Keep `CLAIM_ADVENTURE_CACHE` one-shot; a second claim of the same id throws. Kingdom `farm`, `lumber`, `quarry`, and `mine` rates stay as they are.
- [ ] Give the three roles distinct inspectors using the sites that already exist. Home town: `RETURN_TOWN` resumes the same Kingdom and does not refill movement, resurrect the army, or reset encounters. Hostile town: Assault starts finite Defense and a win pushes `town` into `capturedSettlements` once; a second `START_ADVENTURE_DEFENSE` throws. Dwelling: recruitment uses the current offer. A painted village or camp may take over the ruin or dwelling role on a world that already paints one. Do not add a second settlement economy, boats, or naval combat.
- [ ] Keep one shrine site per region and the current type assignment (skill on grasslands, feywild, jade-karst; spell on tundra, underworld, astral-peaks, sunken-jungle; kno on haunted-marsh, archipelago, blood-moon; xp on desert-volcano, mesa-savanna). The scene must show which of the four it is. Skill, Wisdom, Knowledge, and XP keep `applyAdventureShrine`. Wisdom 1 enables Slow and Lightning Bolt, Wisdom 2 enables Fireball, Wisdom 3 enables Resurrection, and the four level-1 spells stay available. Knowledge does not write `hero.bonus.kno`. A second claim throws.

Pass: from a grasslands save, the player clicks a visible cache, walks the preview, collects once, and reload omits that cache. A guard click ends in `BEGIN_ENCOUNTER` and a tactical battle whose result returns to the same cell. A hostile-town click on underworld, blood-moon, or sunken-jungle starts Defense with `adventureOrigin.siteId === "town"`. Mill and mine no longer change `resources`. Shrine claims change only the field named above. The screenshot pass is a closed-panel view where those objects are distinguishable. It stays open until the capture exists.

### 4. Make the walked path match the painting

Pathfinding is already authoritative for the mask. The mask does not match the painting. `adventureMap()` blocks `terrainMasks` and reopens bridge cells. `defaultTerrain` is `plains`, so any cell absent from the mask is walkable. `travelSample()` interpolates in a straight line from cell center to cell center.

Seed `123456789` mask counts (blocked cells include site footprints as well as masks):

| World | Water | Bog | Lava | Cliff | Bridge records | Open / 160 | What the production painting shows |
| --- | --- | --- | --- | --- | --- | --- | --- |
| grasslands | 15 | 0 | 0 | 6 | 3 | 120 | Branching river, several stone bridges, mountain frame, waterfall |
| tundra | 0 | 0 | 0 | 12 | 0 | 112 | Cliff chasms and rope or timber crossings; almost no open water |
| haunted-marsh | 0 | 7 | 0 | 3 | 0 | 119 | Flooded woodland and causeways |
| desert-volcano | 4 | 0 | 10 | 7 | 0 | 102 | Oasis water and lava channels |
| underworld | 7 | 0 | 0 | 5 | 0 | 115 | Underground river and void |
| feywild | 2 | 0 | 0 | 4 | 0 | 120 | Terrace edges and streams |
| archipelago | 73 | 0 | 0 | 2 | 4 | 71 | Sea between islands; decks are the connections |
| mesa-savanna | 0 | 0 | 0 | 10 | 0 | 122 | Canyon voids and suspension crossings |
| astral-peaks | 0 | 0 | 0 | 12 | 0 | 120 | Cloud voids and viaducts |
| blood-moon | 0 | 0 | 8 | 6 | 0 | 115 | Green fissures |
| jade-karst | 10 | 0 | 0 | 6 | 2 | 122 | Rivers, waterfalls, curved bridges |
| sunken-jungle | 17 | 0 | 0 | 4 | 3 | 119 | Flooded basin and stone or rope bridges |

`paintAdventureChannel()` and `paintAdventureBridge()` return immediately. Leave them disabled. Do not paint a procedural river over the production art.

- [ ] Before editing a world, record one illegal crossing: world id, seed, start cell, clicked cell, and the preview cells that cross painted water, a cliff, a lava gap, or a mountain. Grasslands and tundra are the first pair to record.
- [ ] For each of the twelve production paintings, overlay the blocked cells and bridge cells on the raster. Water, sea, lava, fissures, cliffs, canyon voids, and building footprints are blocked. A painted deck or causeway is a bridge cell and is walkable. A snowfield or dune with a road on it may stay plains. Do not mark a whole mountain cell open just to connect a site.
- [ ] If a deck is narrower than one 16×10 cell, add a versioned finer clearance layer and bump `ADVENTURE_GEOMETRY_VERSION` together with `ACTIVE_ADVENTURE_GEOMETRY_VERSION`, source hashes, and save migration. A v5 geometry must not be blanked by a v4-only gate.
- [ ] Preview, `MOVE` cost, `travelSample` points, and fog discovery use that same route. A sample segment must not cross a blocked cell. Diagonal steps stay illegal when either side cell is blocked.

Pass: the recorded illegal click now throws `Blocked terrain` or `No legal route`. A second click along the painted road or deck returns a route whose cells stay on open or bridge cells, and `MOVE` deducts exactly `route.cost`. One overlay image per world shows the mask on the painting. Those overlays are the clearance evidence. They are not owner acceptance.

### 5. Make the closed-panel controls the game controls

Icon trays already exist: `.adventure-quick-access` (quests, bag, camp, diplomacy) and `.adventure-camera-controls`, both 48×48 CSS pixels. The confirm-route control is already a dock medallion. The four-direction pad is already secondary. Leave that pad inside the disclosure.

What still reads as a form is the Adventure choices stack: site claim buttons, shrine buttons, "Travel to …", Rest, End day, and the "Manual navigation & places" disclosure, opened from the dock entry "Travel and sites" (`adventurePanelRequested`).

- [ ] With the panel closed, destination select, route confirm, collect, fight, visit, assault, and unlocked region travel are scene-edge controls with a visible route and the movement cost. Rest and End day stay on the camp medallion. Rest still spends 1 move and refills mana. End day still calls `endDay()` (next day, rolled weather, half of maximum mana added and then capped) and then sets adventure movement with `dailyMoves()`. It does not restore claimed caches or reroll offers.
- [ ] Keep resource symbols plus amounts on the HUD. Put resource names in the accessible description.
- [ ] Keep primary targets at least 48×48 CSS pixels, with disabled, selected, and pending states.

Pass: a closed-panel play note lists the controls used to move, collect, fight, and exit, and a capture at the three sizes shows those controls on the painting. The direction pad is reachable from the disclosure and is not the row the player must use first. Keyboard focus reaches the same actions.

### 6. Match the reference pictures in composition, then stop

Use the pictures as composition targets.

- M11 `design-preview/generated/landscape-mocks-20261003-efcd7a7e/images/11-adventure-overview.jpg`: terrain fills the frame, the mounted hero is readable, loose piles and a road guard sit on the ground, the town and roads read at a glance, and the HUD is a compact edge.
- M12 `12-adventure-crossing.jpg`: the rider stays on the bridge deck from bank to bank, and the crossing action sits at the screen edge.
- M13 `13-adventure-foot.jpg`: arrival shows a small local action card and a grounded hero. The "Woodcutter's Hut" label and the "20" price are sample copy, not a new building or price.
- `C:/Users/pupan/Downloads/image_3a075f90.jpg` is present. Use its readable split between a friendly town, a hostile stronghold, a camp, loose treasure, and a selected mounted hero. Leave out the seven-resource bar, rival turn, and Town Portal.
- `C:/Users/pupan/Downloads/image_4f5e15d7.jpg` is present. Use the road-centered hero, the river that blocks travel except on the bridge, separate enemy stacks, and a shrine that is not the same shape as the town. Leave out the hex grid, the duplicated End Turn control, and Town Portal.

The twelve approved vast-map files are the per-world look. Register gameplay to the production painting, which will not match the mock's landmark coordinates.

- [ ] For each world, one overview capture and one hero-scale capture against that world's production painting. For grasslands, also capture a bridge crossing in motion and an arrival card. Do not paste the mock or the Downloads JPG into the runtime.

Pass: the captures exist and a written note per world says what still differs. The note does not mark the world accepted.

## Asset decision

No paid generation in this handoff. The twelve production maps are reused. Generate a new raster only after the local repair named on that row is recorded as inadequate at play size. One missing token does not authorize a new set of twelve maps.

Inspected this pass: all twelve filenames in `assets/mocks/owner-approved-vast-adventure-maps-20261020/` (`01` through `12`, using `11_Vast_Map_Jade_Bamboo_Karst_Clean.png`), M11–M13, both Downloads JPGs, all twelve `assets/derivatives/adventure-world-maps-generated-20261020/*-adventure-v1.png` files, and the object files below. Grasslands and tundra production paintings were opened, plus the shrine, exit, food cache, and bandit sheet.

| Need | File inspected | Decision | Reason |
| --- | --- | --- | --- |
| Region terrain | Twelve `*-adventure-v1.png` production maps, about 1672×940. Grasslands shows the branching river and bridges. Tundra shows cliffs and crossings with no water mask. | REUSE | The gap is the mask and the camera, not a new painting. |
| Approved look | `01_Vast_Map_Grasslands_Sunny.png` through `12_Vast_Map_Sunken_Jungle_Ruins_Ziggurat.png` | REUSE as reference only | Gallery examples. `11b` and the bonus files stay unused by the runtime. |
| Loose food, wood, stone, gold | `adventure-world-objects-generated-20261020/resources/*-cache-v1.png`, 1536×1024 RGBA. Alpha max is 254 and fully opaque pixels are 0, so a dark halo is in the matte. The food image is a floating still-life. | LOCAL_REPAIR | Cut the halo and ground the pile. GENERATE_IF_MISSING one grounded four-resource pickup set only if the repaired pile still shows a backdrop at play size. |
| Road guards | `enemies/bandit-patrol-v1.png`, `enemies/wild-pack-v1.png`, 1536×1024 RGBA, alpha max 254, zero fully opaque pixels. The bandit file is a three-pose sheet on a dark gradient. | LOCAL_REPAIR | Crop one pose, remove the vignette, place the feet on the cell. GENERATE_IF_MISSING one grounded enemy token only if that crop still shows the sheet background. |
| Skill, XP, Knowledge, and spell shrines | `environment-20261006/sites/adventure-site-shrine.png`, 773×828 RGBA, alpha 0–255. It is one stone-and-timber chapel. | LOCAL_REPAIR | Use the monument already painted on that production map, and draw a distinct local badge for skill, XP, Knowledge, and spell. GENERATE_IF_MISSING one small prop only for a type that has no readable monument on the painting and whose badge is illegible at play size. Do not recolor this chapel four times and stamp it on every region. |
| Region exit | `environment-20261006/sites/site-exit.png`, 816×938 RGBA, alpha 0–255. The arch is usable. The opening contains a second painted mountain scene. | LOCAL_REPAIR | Clear the opening so it does not show another landscape. A sealed/open state can be a local overlay. GENERATE_IF_MISSING a new arch only if the repaired opening still reads as a picture frame. |
| Town, camp, village | Painted into each production map. `sites/fortified-town-rock-island-v1.png` is a separate rock-island castle, 1536×1024, alpha max 254. | REUSE the painting. LOCAL_REPAIR a banner for hostile, owned, and cleared. | Do not stamp the rock-island castle on top of a painted settlement. |
| Mill and mine sprites | `adventure-site-mill.png`, `adventure-site-mine.png`, RGBA with real transparency. Seven worlds already set mill to `runtime-object`. | REJECT as resource buildings | The Kingdom already produces food and gold. Hide the extra stamp. The painted mill may remain scenery. |
| Bridge sprite | `bridges/stone-arch-bridge-v1.png` | REJECT as an overlay | Decks are already in the paintings. Register those decks as bridge cells. |
| Hero and mount | Existing class bodies, rigs, and `travelSample` facing | REUSE | Replace a body only after a play-size capture shows a static cutout or feet off the deck. That capture is not in this handoff. |
| Boats, seven-resource icons, Town Portal | Present only in the reference pictures | REJECT | They are not rules of this game. |

## Preservation

- Migrate existing saves. A grasslands save keeps its hero, army, wallet, pending battle, collected caches, and resolved guards.
- One wallet. Region archives store region progress, not a second copy of resources.
- Do not copy executable files from `C:/dev/ages-of-dominion`.
- Do not build an APK, install on a device, start a paid image job, or make a Git commit as part of this checklist.
- Whole-game completion, Kingdom terrain, and owner acceptance stay separate open gates.

## What this document does not prove

The 24 October command journey and the 346-test suite are historical automation. They do not prove on-screen pixels, painted clearance, or a natural play-through. Browser checks against `http://localhost:4174/?audit` were already recorded as timed out. This checklist does not repeat that browser run and does not mark it passed.
