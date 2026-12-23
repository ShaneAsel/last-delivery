# Last Delivery

[Play Last Delivery](https://jump.asel.one/)

A shared blueprint where the crowd draws the road. Every active player gets a truck and one parcel. All trucks approach at one fixed speed in still air. Clear the tower and land the front wheel between the flags. Your truck needs to stay on the bridge to deliver the parcel.

## Play locally

Use Bun and Node 22 or newer. Run `bun install --frozen-lockfile`, then `bun run dev`. Open [the local game](http://127.0.0.1:8795/) in multiple tabs to play together. Wrangler keeps this lobby's SQLite state in `.wrangler/play`.

Drag toward the gap during the ten-second countdown. The end of the stroke sets ramp length and height. The last part of the drag influences the launch angle. On a phone, slide below the bridge to make fine adjustments without covering the ramp. Tap the ramp area to set the tip directly. Use the + and − controls or arrow keys for adjustments. Your line and truck are yellow. Every crossing starts with a short ramp. With no input your truck stays parked and you watch the crossing. The yellow dots trace the arc to its crest and fade over the first part of the descent. A dot marks touchdown and an X marks a miss. The recap identifies strikes, insufficient height, tip-overs and distance errors. Open Help for the rules and personal delivery count. Audio starts muted.

The crossing takes 15 seconds, including 2.8 seconds for the jump and 2.2 seconds for results. The server generates a new crossing each round. Read the signed elevation above the flags and clear any striped tower on the way across. A successful crossing adds its span to a shared distance streak. If all submitted drawings miss, the streak resets. Empty crossings leave the score alone. A 70% success rate triggers a visual celebration. The closest landing gets credit, and four recent leading ramps leave faint traces.

## Daily leaderboard

Tap the trophy below the online count. The world leaderboard shows ten drivers plus your own rank and parcel count. Ties share a rank and the top ten use driver number to order ties. The board refreshes when opened and at results while open. It resets at midnight UTC. Only successful human deliveries since this release count, with at most one leaderboard credit per browser per crossing. Separate tabs still contribute separately to the world total.

A random browser identifier in local storage ties your daily results together. Clearing site data, switching browsers or using another device starts a separate entry. If storage is unavailable, the identifier lasts for that tab. This anonymous board offers no account recovery or identity verification. The server stores successful drivers and delivery counts in SQLite and clears previous dates on the next lock. Public responses expose only generated driver numbers, counts and rank.

## Generated crossings and AI playtesting

The server uses the crossing number to seed a deterministic search. It draws gap lengths from 43.0 to 68.7 m and target widths from 6.0 to 8.8 m. Landings can be up to 4.8 m lower or 6.8 m higher than the launch deck. Longer crossings can have a striped tower. Both tires and the underside of the truck must clear the full width of its cap. Aim near the middle of the flags. Front-wheel touchdown sets the landing position. The truck must also get its rear wheels onto the deck. The rear wheels can finish rolling beyond the flags.

If the rear axle is over the gap, the truck pitches as it rolls forward. A steeper descent can drop the rear faster. The game finds where the rear tire or underside meets the edge and checks the loaded truck’s center of mass against that support. A balanced truck pulls the rear tire up over the lip and brakes. An unbalanced truck pivots around the lip, slips off and falls. A tip-over earns no parcel or distance credit. Reduced motion shows the tilted pose.

The playtester runs the same fixed-speed trajectory and collision checks as a live submission. It checks the default ramp and 17 steps of the phone height control. The first two positions must fall short and at least two adjacent positions must succeed, with six winning positions at most. Candidates that pass this screen face 2,048 simulated shots spanning 16 ramp lengths, 32 heights and four launch bends. Between 12% and 28% must land. A tower must stop at least 40 probes. These are simulation criteria, not a predicted human win rate. After 16 rejected candidates the server playtests a known reference course as a fallback. There is no external inference call or training job.

Only the server generates crossings. The lobby stores the accepted geometry and existing scores together, then sends that geometry and the same start time to new arrivals, reconnecting players and everyone at the round change. Devices scale the drawing to fit their screen. They cannot choose their own course or report a successful delivery. The protocol version keeps tabs with obsolete scoring code out of the live round. Refresh any tab that was already open before the leaderboard update.

## Architecture

- One Cloudflare Worker serves static files and upgrades same-origin WebSockets at `/live?course=4`. A SQLite-backed Durable Object named `world` coordinates every real player.
- The server owns the clock, bounds checks, lock, scores and records. Each tab has a random session ID. A dropped socket can reconnect to the same active round. One accepted ramp per ID counts. The public names are generated. There is no account system or paid model API.
- The client draws immediately, sending changed geometry every 500 ms at most, tightening to 215 ms in the final 350 ms to catch late adjustments. The server batches updates every 200 ms and sends everyone the same final list. Clock synchronization is approximate. The most recent submission the server receives before lock is final.
- The client and server share a ballistic trajectory, wheelbase and pitch model. The collision check samples the wheels and underside at two-unit intervals near obstacles and refines first contact by bisection. A tower strike stops the truck. A tire or bumper strike below the deck recoils and falls away. Landing replays use the shared balance calculation and the elapsed time since touchdown. This arcade model uses a fixed load and simplified impact damping. Trucks pass through each other.
- Up to 46 clearly marked practice trucks fill quiet crossings. They are simulated locally and excluded from player scores and online counts. The canvas samples up to 95 other ramps and 45 other launches. All real submissions count.
- The server checkpoints the next round, record, parcel total and recent winning ramps in one row after each active crossing. Drawings are in memory until lock. A runtime restart can interrupt an unfinished crossing. Personal totals live in browser storage. This is an anonymous game. Multiple tabs can act as separate participants.

## Verification

Run `bun run test` for deterministic generation, playtesting, obstacle, physics and scoring tests. Run `bun run build` to make a Wrangler deployment dry run. The dry run uses local files only.

For integration checks, start `bun run dev:test` in another terminal. This separate test lobby uses port 8794 and the default Wrangler storage. Keep other tabs off that port. Run the following commands sequentially.

- `node test/room.js 318` opens 318 local WebSockets, changes each drawing ten times, compares the active course and every locked result and verifies the next round.
- `node test/browser.js` runs desktop and phone-sized Chromium contexts with Playwright. Install its Chromium binary first if necessary using `bunx playwright install chromium`. Screenshots go to the temporary folder on macOS.
- `node test/mobile.js` checks touch input, control sizes, overlays and rotation across 12 viewports in Chromium and WebKit. Install WebKit with `bunx playwright install webkit`. Pass the game URL as an argument to check the published layout as a spectator.
- `node test/difficulty.js` checks one spectator, a deliberate miss, a win with touch controls, the shared score and a fresh start.
- `node test/terrain.js` uses local test fixtures to render steep climbs and drops with towers at phone and desktop sizes and verifies six mobile impact and landing recaps, including a separate reproduction of the crossing 032 ledge strike. It captures the pivot and fall at fixed times on phone and desktop layouts.
- `node test/leaderboard.js` checks that two winning tabs sharing a browser earn only one daily credit.
- `node test/rejoin.js` checks course and clock continuity after reconnection and invalid submissions. Run this with a fresh round and allow a round to finish before other checks.

These checks establish local behavior. Production capacity depends on geography, timing, fan-out and provider limits. Benchmark production latency and watch for overloaded responses before a large launch.

## Deployment

Published December 22, 2026 on Cloudflare Workers as [jump.asel.one](https://jump.asel.one/), with Static Assets and one SQLite-backed Durable Object. Leaderboard, arc and ledge release `ac0f547c-8f8e-43d0-b4ac-6706190edbc8`. The custom domain is configured in `wrangler.jsonc`. The workers.dev and preview URLs are disabled. No application secrets are needed.

For an authorized release, run `bun run build` for a dry run, then `bun run deploy`. Verify the production lobby with `node test/release.js`. It checks distinct WebKit and Chromium connections and matching generated courses and a shared round start without submitting drawings. Keep the load test on localhost.

## Original hosting estimate

The original scenarios below predate the daily leaderboard. Opening the leaderboard and refreshing it during play add messages and SQLite reads. Each credited driver also adds a database write and index updates. The figures below exclude this usage.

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
