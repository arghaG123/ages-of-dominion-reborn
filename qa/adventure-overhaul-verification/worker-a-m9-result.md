# Worker A — M9 live play after the button-detach fix

Shared checkout. No branch. No commit. No product source edits.

## Commands

### `node --test tests/e2e/*.test.mjs` — PASS

Exit code 0. Elapsed about 768s.

```
ℹ tests 105
ℹ suites 0
ℹ pass 105
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 767173.7143
```

Tier5-1 through Tier5-4 passed in this run. The suite was allowed to finish.

### Server

`node scripts/serve.mjs 4199` ignored the bare argument and listened on 4173 (`Reborn local preview: http://127.0.0.1:4173`). That process was stopped. Play used `node scripts/serve.mjs --port 4199`, which printed `http://127.0.0.1:4199`. Port 4174 was not opened.

After the shots, process 13316 was stopped. A follow-up check found no listener on 4199 or 4173 and no `serve.mjs` process. The tier 5 harness was not still running; the e2e process had already exited.

## Live measurements

Browser tool on `http://127.0.0.1:4199/`. Fresh campaign, Knight, Enter the valley, Adventure, Leave town. Sunlit Riverlands. Hero started at 6,5 with 5/5 moves.

Requested viewports came back as client sizes 1280×720, 934×424, and 826×375.

| Check | Result |
|---|---|
| Console errors, page errors, failed resource responses during the instrumented grasslands session | 0, 0, 0 |
| Horizontal overflow | 0 at all three sizes |
| Zoom out `getBBox` | width 15, height 4, fill `rgb(248, 237, 208)`, stroke `none`. Height is not greater than 4. |
| Zoom in `getBBox` | 15×15, same fill |
| End Day `getBBox` | 20×25, same fill |
| Visible End Day controls | 1 (`adventure-quick:end-day`). A second `adventure-end-day` button exists in `#choices` with a 0×0 box while the panel is closed. |
| Minimap label | `Sunlit Riverlands`, not `VALLEY`. Later realms: Frostpeak Tundra, Ashen Oasis, Crystal Underworld, Sylvan Feywild. |
| `.adventure-road-network` | 0 elements |
| `#labels span` intersecting `#nav`, `.adventure-hero-panel`, or `#adventure-minimap` | 0 hits at the three grasslands sizes |
| Idle `#adventure-fx` pixel delta, 0–1200ms | 0 while the browser matched `prefers-reduced-motion: reduce`. After emulating `no-preference`, delta was 231841 of 1571680 pixels. |
| `#world` full child teardowns over 1000ms | 0 |
| Reduced motion turned on in Settings | canvas delta 0 over 800ms. The setting was then turned back off. |
| Route | Cell 8,6 is 3 tiles from 6,5. A current route segment and a compact Move pill appeared. No blocking center card. Cost 3. |
| Ride | Moves went from 5/5 to 2/5. Visited grew from `6,5` to `6,5`, `7,5`, `8,6`. The ride stopped on unresolved guard `grasslands:guard-8,6`. |
| Wheel | Frame scale went from 0.766 to 1.527 (about 2× the fitted scale). World edges stayed outside the stage (no blank bars). Zooming back reached 0.766 with cover left/top/bottom 0 and right about −0.7px. |
| Minimap | A pointer on the minimap changed the frame matrix. Follow Hero changed it again, to a 0,0 translation. |
| Cache | Wood cache collected, +146 wood (250 → 396). |
| Shrine | Skill shrine offered Offense and Luck. Offense was learned. `claimedSites` includes `shrine`. |
| Bridge | Cell 11,4 offered `Cross Bridge` and was affordable. Hero ended on deck cell 11,4 with 0 moves. |
| Reload | Restored x,y 11,4; moves 0; visited those 8 cells; collected cache `wood`; claimed shrine; wood 396; Offense rank 1; day 3. |
| Guard battle | Fight entered tactical battle. Auto resolved as Defeat. Screenshot 12. |

Screenshots 06 and 07 were not taken. The first ride finished, and the guard card was already up, before another screenshot could land. 05 is that arrival, not a mid-travel frame.

## Screenshot paths

All under `qa/adventure-overhaul-verification/`.

- `01-grasslands-1280x720.png`
- `02-grasslands-933x424.png`
- `03-grasslands-825x375.png`
- `04-route-preview.png`
- `05-travel-mid-1.png`
- `08-zoomed-minimap-pan.png`
- `09-cache.png`
- `10-shrine.png`
- `11-bridge.png`
- `12-guard-battle.png`
- `14-tundra-1280x720.png`
- `15-desert-volcano-1280x720.png`
- `16-underworld-1280x720.png`
- `17-feywild-1280x720.png`
- `18-tundra-825x375.png`
- `19-underworld-825x375.png`

## Visual notes

The adventure view does not look like a finished strategy map. At every realm and size, the frame is a dark field of horizontal stripes. Only a small painted patch appears around the hero, shrine, or bridge. Landmark labels float in the empty field. The minimap circle does contain a readable terrain thumbnail. Weather is not visible across the frame.

- 01, 02, 03: Grasslands. The hero is a small mounted figure on one patch. Citadel and Lvl 2 Bandit labels sit on top of each other. At 933 and 825 the minimap name is clipped to “Sunlit Riverlan…”. At 825 the hero panel crowds the lower nav.
- 04: A green route leaves the patch and a compact Move pill sits by the destination. The plaque says “Cost 3 · 5 moves left · Confirm to travel.” A second “Move (3)” label is stacked on the bandit. No center card.
- 05: The ride has already arrived. Two patches are visible. A “Guard ahead” card offers “Fight the guard.” Moves read 2/5. This is not a mid-travel frame.
- 08: After the wheel, minimap pointer, and Follow Hero, the picture still looks like the same striped field and small patches. The zoom is not readable as a map zoom. The guard card remains.
- 09: “Supplies” card, “A loose cache of wood is here,” “Collect · +146 wood.” The hero stands on a small patch. Wood in the top bar had not yet changed in this frame.
- 10: “Skill shrine” card with Learn Offense, Learn Luck, and Decline. Wood in the bar is 396. “Shrine” label is still on the patch. Day 2, 3 moves left.
- 11: Hero is on a bridge patch at the right. The shrine label reads “Shrine · explored.” Day 3, 0 moves. The Cross Bridge pill was already gone when this frame was taken.
- 12: The tactical battlefield is a full painted landscape, unlike the adventure map. The grid, trees, and both armies are visible. The hero plaque text is cramped. The bottom command bar is readable.
- 14 and 18, tundra: One snowy patch in the stripes. Labels for the dwelling, citadel, and water mill float in empty space. At 825 the hero panel covers the lower nav and the mill label sits on the zoom buttons.
- 15, desert-volcano: One sand patch with the mounted hero. “Lvl 2 · Swamp Goblins” floats in the empty field. The minimap shows the desert; the main view does not.
- 16 and 19, underworld: One crystal-city patch. “Abyssal Stronghold” collides with the realm plaque. At 825 that title is cut off and the hero panel covers the nav. The mill label overlaps the camera buttons. The minimap name is clipped.
- 17, feywild: One forest patch. “Elderwood Sanctuary,” “Water mill,” and “Shrine” float on the stripes. No realm-wide weather.

## Server

Stopped. Nothing was left listening on 4199 or 4173.
