# Worker A — shroud recheck

No branch. No commit. No product edits. E2E was not re-run.

Server: `node scripts/serve.mjs --port 4199`. Played `http://127.0.0.1:4199/`. Port 4174 was not used. The process was stopped afterward. Nothing remained listening on 4199.

Fresh Knight campaign, Leave town, Sunlit Riverlands. The browser’s reduced-motion preference was emulated off so the idle-canvas check could run. It was turned back off in Settings after the frozen-frame check.

## Measurements

Client sizes were 1280×720, 934×424, and 826×375. Horizontal overflow was 0 at each. Console errors, page errors, and failed loads were 0 while the page collector was installed.

| Check | 1280×720 | 934×424 | 826×375 |
|---|---|---|---|
| Zoom out bbox | 15×7, fill rgb(248, 237, 208), stroke none | 15×7, same fill | 15×7, same fill |
| Zoom in bbox | 15×15, same fill | 15×15 | 15×15 |
| End Day bbox | 20×25, same fill | 20×25 | 20×25 |
| Visible End Day | 1 | 1 | 1 |
| Minimap text | Sunlit Riverlands | Sunlit Riverlands | Sunlit Riverlands |
| `.adventure-road-network` | 0 | 0 | 0 |
| Label span hits on nav, hero panel, minimap | 0 | 0 | 0 |

Idle canvas with reduced motion off: pixel delta 31937 over 1200ms. `#world` full child teardowns over 1000ms: 0. Reduced motion on: pixel delta 0 over 800ms. The setting was then turned off.

All three icon boxes are wider and taller than 4.

## Screenshots

Replaced:

- `qa/adventure-overhaul-verification/01-grasslands-1280x720.png`
- `qa/adventure-overhaul-verification/02-grasslands-933x424.png`
- `qa/adventure-overhaul-verification/03-grasslands-825x375.png`

## What the three frames show

The striped void is gone. At all three sizes the river, stone bridges, town, mill, trees, and fields are painted across the view. The hero is a mounted knight near the center. Chrome, the hero panel, and the round minimap are readable. The minimap name is clipped by the circle, especially at 933 and 825, where it reads as “Sunlit Riverlan.”

A bright yellow-green rectangle still sits under the hero and does not blend into the grass. A “Lvl 2” badge remains visible on the bandit away from the hero. I do not see a soft cloud over unvisited ground: distant bridges, the town, and the mill are as sharp as the hero’s patch.

## Server

Stopped.
