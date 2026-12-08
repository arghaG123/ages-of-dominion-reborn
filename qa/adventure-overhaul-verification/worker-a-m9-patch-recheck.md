# Worker A — shrine-patch recheck

No branch. No commit. No product edits. Played `http://127.0.0.1:4199/` from `node scripts/serve.mjs --port 4199`. The server was stopped. Nothing remained listening on 4199.

Fresh Knight campaign, Leave town, Sunlit Riverlands. The live DOM had no `[data-adventure-clean-patch]` nodes.

## Screenshots

- `qa/adventure-overhaul-verification/01-grasslands-1280x720.png`
- `qa/adventure-overhaul-verification/02-grasslands-933x424.png`
- `qa/adventure-overhaul-verification/03-grasslands-825x375.png`

## What I see

The bright yellow-green square is still under the hero at 1280×720, 933×424, and 825×375. It is a sharper patch of grass and path that does not match the surrounding field.

I do not see a grid drawn over the map in these three frames.

The painted rivers, bridges, town, mill, and fields fill the view. There is no striped void.
