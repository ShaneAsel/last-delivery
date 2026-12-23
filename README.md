# Last Delivery

[Play Last Delivery](https://jump.asel.one/)

A shared blueprint where the crowd draws the road. Every active player gets a truck and one parcel. The driver chooses between 98, 100 and 102 km/h, then commits to a jump through the current wind. A landing between the flags adds one parcel to the world total.

## Play locally

Use Bun and Node 22 or newer. Run `bun install --frozen-lockfile`, then `bun run dev`. Open [the local game](http://127.0.0.1:8795/) in multiple tabs to play together. Wrangler keeps this lobby's SQLite state in `.wrangler/play`.

Drag toward the gap during the ten-second countdown. The end of the stroke sets ramp length and height. The last part of the drag influences the launch angle. On a phone, slide below the bridge to make fine adjustments without covering the ramp. Tap the ramp area to set the tip directly. Use the + and − controls or arrow keys for adjustments. Your line and truck are yellow. Every crossing starts with a short ramp. With no input your truck stays parked and you watch the crossing. The dotted arc shows the opening of the jump only. The recap shows how far you missed the landing by. Open Help for the rules and personal delivery count. Audio starts muted.

The crossing takes 15 seconds, including 2.8 seconds for the jump and 2.2 seconds for results. Gaps of 43.6–67.2 m, landing zones of 6.0–8.8 m and wind from a 9 km/h headwind to an 11 km/h tailwind change across 280 combinations. A successful crossing adds its span to a shared distance streak. If all submitted drawings miss, the streak resets. Empty crossings leave the score alone. A 70% success rate triggers a visual celebration. The closest landing gets credit, and four recent leading ramps leave faint traces.

## Architecture

- One Cloudflare Worker serves static files and upgrades same-origin WebSockets at `/live`. A SQLite-backed Durable Object named `world` coordinates every real player.
- The server owns the clock, bounds checks, lock, scores and records. Each tab has a random session ID. A dropped socket can reconnect to the same active round. One accepted ramp per ID counts. The public names are generated. There is no account system or paid model API.
- The client draws immediately, sending changed geometry every 500 ms at most, tightening to 215 ms in the final 350 ms to catch late adjustments. The server batches updates every 200 ms and sends everyone the same final list. Clock synchronization is approximate. The most recent submission the server receives before lock is final.
- The driver compares candidate trajectories, favors the middle of the target and accounts for wind and speed changes. The truck is a stylized projectile with a geometric touchdown test. No external inference service or detailed tire and cargo simulation is involved.
- Up to 46 clearly marked practice trucks fill quiet crossings. They are simulated locally and excluded from player scores and online counts. The canvas samples up to 95 other ramps and 45 other launches. All real submissions count.
- The server checkpoints the next round, record, parcel total and recent winning ramps in one row after each active crossing. Drawings are in memory until lock. A runtime restart can interrupt an unfinished crossing. Personal totals live in browser storage. This is an anonymous game. Multiple tabs can act as separate participants.

## Verification

Run `bun run test` for the deterministic physics and scoring tests. Run `bun run build` to make a Wrangler deployment dry run. The dry run uses local files only.

For integration checks, start `bun run dev:test` in another terminal. This separate test lobby uses port 8794 and the default Wrangler storage. Keep other tabs off that port. Run the following commands sequentially.

- `node test/room.js 318` opens 318 local WebSockets, changes each drawing ten times, compares every locked result and verifies the next round.
- `node test/browser.js` runs desktop and phone-sized Chromium contexts with Playwright. Install its Chromium binary first if necessary using `bunx playwright install chromium`. Screenshots go to the temporary folder on macOS.
- `node test/mobile.js` checks touch input, control sizes, overlays and rotation across 12 viewports in Chromium and WebKit. Install WebKit with `bunx playwright install webkit`. Pass the game URL as an argument to check the published layout as a spectator.
- `node test/difficulty.js` checks one spectator, a deliberate miss, a win with touch controls, the shared score and a fresh start.
- `node test/rejoin.js` checks reconnection and invalid submissions. Run this with a fresh round and allow a round to finish before other checks.

These checks establish local behavior. Production capacity depends on geography, timing, fan-out and provider limits. Benchmark production latency and watch for overloaded responses before a large launch.

## Deployment

Published December 22, 2026 on Cloudflare Workers as [jump.asel.one](https://jump.asel.one/), with Static Assets and one SQLite-backed Durable Object. Difficulty update `34263b57-eda7-4005-9fea-0680a10419d4`. The custom domain is configured in `wrangler.jsonc`. The workers.dev and preview URLs are disabled. No application secrets are needed.

For an authorized release, run `bun run build` for a dry run, then `bun run deploy`. Verify the production lobby with `node test/release.js`. It checks distinct WebKit and Chromium connections and a shared round start without submitting drawings. Keep the load test on localhost.

## Hosting estimate

Estimate dated December 22, 2026, in USD using [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) and [Durable Objects limits](https://developers.cloudflare.com/durable-objects/platform/limits/). These are scenarios, not an account bill.

A light launch can fit the free plan. The Durable Object allowance is 100,000 requests and 13,000 GB-seconds per day. One continuously active 128 MB object consumes about 10,800 GB-seconds a day. The free plan can stop serving traffic when quotas run out. Paid Workers starts at $5 per account monthly and includes one million Durable Object requests and 400,000 GB-seconds per month. Additional requests cost $0.15 per million, rounded up to whole billing units. Static assets and outgoing WebSocket messages are free. Each socket upgrade counts as a request and 20 inbound messages count as one Durable Object request.

At the normal client cap, a player sends up to 22 drawing messages per 15-second crossing. This is about 264 billable requests per active player-hour, plus upgrades, identification and any reconnects. Example operating costs assume all players draw continuously during their sessions, 30 days, one new connection per player-hour, no other usage consuming account allowances, and no add-ons.

| Activity | Estimated monthly hosting |
| --- | --- |
| 100 players for 20 minutes daily | $0 on Free |
| 318 players for one hour daily | $0 on Free at about 84,286 requests per day |
| 100 players continuously | $7.85 on Paid |
| 318 players continuously | $14.00 on Paid |

The last case assumes about 60.69 million billable Durable Object requests per month. The single object's duration is about 324,000 GB-seconds in 30 days. Concurrent connections share that duration. This model excludes unusual reconnects, abusive traffic, taxes, a custom domain and other account usage. It is not a spending cap. At 318 active players the client cap permits about 636 incoming drawing messages per second before the last 350 ms. Synchronized last-moment edits could briefly exceed 1,000 messages per second. Cloudflare lists a soft limit of 1,000 requests per second on one object. Actual capacity may be lower, especially with broadcast traffic.
