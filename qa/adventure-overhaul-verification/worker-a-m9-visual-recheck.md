# Worker A — visual recheck

No branch. No commit. No product edits. Played `http://127.0.0.1:4199/` from `node scripts/serve.mjs --port 4199`. Port 4174 was not used. The server was stopped. Nothing remained listening on 4199.

Fresh Knight campaign, Leave town, Sunlit Riverlands.

Client sizes were 1280×720, 934×424, and 826×375.

## Measurements

Console errors 0, page errors 0, failed loads 0, horizontal overflow 0 at all three sizes.

| | Zoom out | Zoom in | End Day |
|---|---|---|---|
| Box | 15×7 | 15×15 | 20×25 |
| Paint | fill rgb(248, 237, 208), stroke none | same | same |

Each width and height is greater than 4. One visible End Day. Minimap text is Sunlit Riverlands. No `.adventure-road-network`. No `#labels span` intersects `#nav`, `.adventure-hero-panel`, or `#adventure-minimap`. The hero panel does not overlap `#nav` at 934×424 or 826×375.

## Screenshots

- `qa/adventure-overhaul-verification/01-grasslands-1280x720.png`
- `qa/adventure-overhaul-verification/02-grasslands-933x424.png`
- `qa/adventure-overhaul-verification/03-grasslands-825x375.png`

## What I see

No striped void. The river, bridges, town, mill, and fields are painted across the frame, with a darker haze away from the hero.

The yellow-green rectangle under the hero is still there at all three sizes. It is a bright square of grass and path that does not match the surrounding map.

I do not see a “Lvl” badge on the distant guard. The creature sprite is still visible. Its accessible name still includes “Lvl 2 · Bandit.”

The minimap shows the full words “Sunlit Riverlands.” They sit on the circle’s rim and are not cut down to “Sunlit Riverlan.”

The hero panel does not cover the nav. The War button stays visible beside the panel, including at 825×375.

Faint grid lines remain visible over the terrain in all three frames.
