# Worker A — radial fog recheck

No branch. No commit. No product edits. Played `http://127.0.0.1:4199/` from `node scripts/serve.mjs --port 4199`. The server was stopped. Nothing remained listening on 4199.

Fresh Knight campaign, Leave town, Sunlit Riverlands.

## Screenshots

- `qa/adventure-overhaul-verification/01-grasslands-1280x720.png`
- `qa/adventure-overhaul-verification/02-grasslands-933x424.png`
- `qa/adventure-overhaul-verification/03-grasslands-825x375.png`

## What I see

A sharp brighter square is still under the hero at 1280×720, 933×424, and 825×375. Its edges are straight. The painted rivers, bridges, town, mill, and fields fill the rest of the view through a darker haze.

On the 1280 frame the bright pixels run from x 587–693 and y 312–407. That box matches the page element at the center point (640, 360):

- tag `polygon`
- id empty
- class empty
- `data-adventure-cell="6,5"`
- `data-open="1"`
- no href or src
- box x 587.2, y 312.5, width 105.66, height 95.04

The image under that point is the full terrain, not a square-sized asset: `img#terrain`, `src="assets/derivatives/adventure-world-maps-generated-20261020/grasslands-adventure-v1.png"`, box 1690.5 × 950.4, `data-terrain-status="generated-game-specific-world-map-v4"`.
