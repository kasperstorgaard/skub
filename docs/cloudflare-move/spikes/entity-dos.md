# Spike: one DO, entity DOs, or D1 read replicas

> The design adopted from this spike is
> [decision 60](../decisions.md#60-store-entity-durable-objects-with-the-puzzle-as-the-record):
> puzzle-first with an alarm outbox, an all-time HighscoreDO, and no per-week
> leaderboard object (the weekly board is computed from that week's dailies).

Throwaway Worker in `spike-entity-dos/` (branch `spike/entity-dos`, from
`origin/main`), 2026-11-29. Deployed as `spike-entity-dos` on `*.workers.dev`;
all numbers are from Denmark against the deployed Worker (edge CPH, DOs in AMS
or ARN). Plain Worker built by `cf deploy` + vite-plugin v2, no Astro: the
question is the store, not the framework.

Compared:

- **A, one DO** (`OneDO`): every table in one object, a solve is one
  `transactionSync` (today's plan).
- **B, entity DOs**: `PlayerDO` (per player id), `PuzzleDO` (per slug),
  `LeaderboardDO` (per ISO week). Built in three solve flows, below.
- **C, D1 with read replicas:** researched, **not built** (see the research
  section).

## Versions

cf 1.0.0-rc.6 · @cloudflare/config 1.0.0-rc.5 · @cloudflare/vite-plugin
2.0.0-rc.6 · vite 8.3.8 · typescript 7.0.2 · bun 1.4.5 · node 22.23.5 (runs `cf`
and the bench scripts). compatibilityDate 2026-11-20. The account turned out to
be on the **Workers Free plan for Durable Objects** (the follow-up hit "Exceeded
allowed rows written in Durable Objects free tier", 100,000 rows per day). The
first round's "Paid" assumption was wrong; the numbers are unaffected, the
1000-parallel-RPC dump simply wasn't limited by it.

## Results

Solve POST and reads, TTFB in ms (Node `fetch`, headers received, one kept-alive
connection, 30 samples after one discarded, sequential). Baseline: `GET /ping`
(Worker only) p50 11, p95 27. "Returning" = the player's `PlayerDO` already
exists; "new player" = the solve creates it. A's numbers in
[astro-workerd.md](astro-workerd.md): GET + 1 DO read p50 40, POST + 1 DO write
p50 37 (curl, different client; not strictly comparable, `OneDO` rows below are
the like-for-like baseline).

| Solve POST (flow)                                                       | returning p50 / p95 | new player p50 / p95 | same player, 40 in a row p50 / p95 | When a failure after the first commit loses data          |
| ----------------------------------------------------------------------- | ------------------- | -------------------- | ---------------------------------- | --------------------------------------------------------- |
| **A** `OneDO`, one transaction                                          | 46 / 55             | 50 / 133             | 46 / 58                            | n/a: one commit                                           |
| **B** PuzzleDO only (no follow-ups, floor)                              | 41 / 43             | 41 / 44              | 45 / 49                            | n/a                                                       |
| **B1** puzzle-first, awaited fan-out to Player + Leaderboard            | 84 / 98             | **315 / 510**        | 80 / 89                            | Worker dies before fan-out: lost until the client replays |
| **B2** puzzle-first, `ctx.waitUntil` fan-out                            | 43 / 50             | 44 / 62              | 47 / 59                            | Same as B1, and `waitUntil` isn't durable                 |
| **B3** puzzle-first, outbox row + alarm in PuzzleDO                     | 46 / 50             | 47 / 53              | 46 / 48                            | Nothing: alarm redelivers (tested)                        |
| **B4** player-first: commit in PlayerDO, outbox alarm to Puzzle + Board | 72 / 109            | **296 / 499**        | 46 / 127                           | Nothing: alarm redelivers (tested)                        |

| Read (warm, p50 / p95) | B (entity DO)                                                   | A (`OneDO`) |
| ---------------------- | --------------------------------------------------------------- | ----------- |
| Leaderboard top 10     | 34 / 40 (LeaderboardDO)                                         | 33 / 38     |
| A puzzle's path groups | 34 / 47 (PuzzleDO)                                              | 33 / 46     |
| A player's history     | 34 / 148 (PlayerDO; one 166 outlier run, 40 in the earlier run) | 34 / 44     |

| Other measurements                                                  | Result                                                                                                        |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Creating a new DO (hinted `weur` PuzzleDO, 30 new slugs)            | p50 248, p95 486, min 178                                                                                     |
| New `PlayerDO`, unhinted vs `locationHint: "weur"` (30 each, twice) | p50 290/272 unhinted vs 294/269 hinted: no difference                                                         |
| Where an unhinted `PlayerDO` landed (Worker at CPH)                 | AMS for most, ARN for some (from `/cdn-cgi/trace` inside the DO). Hinted `weur` objects: AMS.                 |
| Replay the same solve twice, every flow                             | Second call `inserted:false`; one row in each of Puzzle, Player and Leaderboard (no double score)             |
| Crash after PuzzleDO commit, B1 / B2                                | 500 to the client; Puzzle has the solution, Player and Leaderboard have nothing. The client's replay fixes it |
| Fan-out fails twice, B3 (no client replay)                          | Alarm retried (2 s, then 4 s back-off); leaderboard + player rows appeared ~6 s after the POST                |
| Crash after PlayerDO commit, B4 (500 to the client, no replay)      | `pending=1` in PlayerDO right after; Puzzle + Leaderboard + Player all correct 3 s later                      |
| Outbox forwarding fails twice, B4                                   | `pending` 1 → 0 within ~9 s, all three stores correct                                                         |
| Daily-puzzle burst, 300 concurrent POSTs (one slug, one week)       | 0 errors in every flow. All answered in 0.9-1.1 s wall (client limited, see below)                            |
| B3 outbox drain after a 200-solve burst, all new players            | 7.4 s to drain (~30/s)                                                                                        |
| B4 outbox drain after a 200-solve burst, all new players            | 1.4 s (each PlayerDO drains its own outbox in parallel)                                                       |
| Export by iteration: one Worker call dumps 1000 `PlayerDO`s         | 4.2-4.3 s (200: 0.84 s), 0 errors                                                                             |
| Preview isolation, 4 DO classes via `exports`, + DO-to-DO + alarms  | Pass (below)                                                                                                  |
| Cold, after idle                                                    | See "Cold" below                                                                                              |

## Research (cloudflare docs, fetched 2026-11-29)

Limits,
[DO limits](https://developers.cloudflare.com/durable-objects/platform/limits/):

- SQLite DOs: unlimited objects; 500 classes per account on Paid; **10 GB per
  object**; account storage unlimited on Paid (5 GB Free).
- **~1,000 req/s soft limit per object**; extra requests queue, then fail with
  "overloaded". Simple small `get()` can go higher, big JSON or several `list()`
  calls lower. Avoid `blockConcurrencyWhile()` on regular requests (~5 ms each,
  caps an object near 200 req/s)
  ([rules](https://developers.cloudflare.com/durable-objects/best-practices/rules-of-durable-objects/)).
- CPU per request 30 s default (up to 5 min). Alarm handler wall time 15 min.
- 6 simultaneous outgoing connections per request. SQL: 100 columns per table, 8
  MB per row, 100 bound parameters, 100 KB statement.

Pricing,
[DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
(SQLite storage billing started January 2026):

| Metric       | Paid: included per month | Beyond           |
| ------------ | ------------------------ | ---------------- |
| Requests     | 1 M                      | $0.15 / M        |
| Duration     | 400,000 GB-s             | $12.50 / M GB-s  |
| Rows read    | 25 B                     | $0.001 / M       |
| Rows written | 50 M                     | $1.00 / M        |
| Stored data  | 5 GB-month               | $0.20 / GB-month |

Plus the $5/month Workers Paid base. Each RPC call is one DO request (each
method call on a stub is its own session). An alarm invocation is a request and
`setAlarm()` is one row written. Index updates count as extra rows written.
Duration is wall-clock while an object runs, at 128 MB flat; a non-WebSocket
object idle for 10 s can hibernate and isn't billed then, otherwise it is
evicted after 70-140 s
([lifecycle](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/)).

Other:

- **PITR:** SQLite DOs restore to any point in the last 30 days, per object, via
  `getCurrentBookmark()`, `getBookmarkForTime()` and
  `onNextSessionRestoreBookmark()`; not in local dev
  ([storage API](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/)).
  Each object has its own history: there is no point in time across objects.
- **Placement:** an object is created near the data centre of its first `get()`;
  only the first `get()` uses `locationHint` (best effort); objects don't move
  ([data location](https://developers.cloudflare.com/durable-objects/reference/data-location/)).
- **RPC between DOs:** supported (compat date >= 2024-04-03); always `await` the
  call. Recommended shape: one DO per coordination unit, not a global one; shard
  if one atom exceeds ~1,000 req/s.
- **Alarms:** one per object, at-least-once, retried on throw with exponential
  back-off from 2 s, up to 6 retries; each invocation is billed as a request
  ([alarms](https://developers.cloudflare.com/durable-objects/api/alarms/)).
- **Queues:** $0.40 / M operations after 1 M per month, a typical delivery is 3
  operations (write, read, delete), 4 days default retention, 3 default retries
  and a DLQ
  ([pricing](https://developers.cloudflare.com/queues/platform/pricing/)). Not
  built here; the alarm outbox plays the same role without another service.
- **D1** ([limits](https://developers.cloudflare.com/d1/platform/limits/),
  [pricing](https://developers.cloudflare.com/d1/platform/pricing/),
  [read replication](https://developers.cloudflare.com/d1/best-practices/read-replication/)):
  10 GB per database (cannot be raised), up to 1,000,000 databases, 1,000
  queries per Worker invocation on Paid. Each database is single-threaded,
  ~1,000 queries/s at 1 ms per query, "overloaded" when the queue fills. Same
  row prices as DO SQLite, storage $0.75/GB-month beyond 5 GB, no compute or
  egress charge. Read replicas: automatic in WEUR, EEUR, ENAM, WNAM, APAC and
  OC, no extra charge, only through the Sessions API (`env.DB.withSession()`) on
  the Worker binding. Replication is asynchronous; a session carries a bookmark
  so reads are sequentially consistent (read-your-writes, monotonic reads); all
  writes go to the one primary.

## Method

- Worker: `spike-entity-dos/src/worker.ts`. DOs reached through `exports`
  (`cloudflare:workers`), as in decision 52. `PuzzleDO`, `LeaderboardDO` and
  `OneDO` are hinted `weur`; `PlayerDO` is not, per the coordinator's request
  (`?ph=1` on a request switches the hint on for the placement comparison).
- Idempotency everywhere on the solution id: `INSERT ... ON CONFLICT DO NOTHING`
  (not `INSERT OR IGNORE`, see Gotchas). `PuzzleDO.solve` is one
  `transactionSync`: insert the solution, bump or create the path group, and
  report whether this solution is the path's first finder.
- Solve flows (`POST /solve?mode=`): `one` (A), `puzzle` (PuzzleDO only),
  `await` (B1), `waituntil` (B2), `alarm` (B3), `player` (B4).
  - **B1/B2:** after the PuzzleDO commit the Worker calls `PlayerDO.recordSolve`
    and `LeaderboardDO.addScore`, in parallel, awaited (B1) or in
    `ctx.waitUntil` (B2). Fan-out runs on every call, replays included.
  - **B3:** the solution row has `fanned=0` (the outbox). After the commit
    `PuzzleDO` arms an alarm; `alarm()` fans out the pending rows (100 per run,
    re-arms while rows remain), marks them `fanned=1`.
  - **B4:** `PlayerDO.solveFirst` inserts the solve with `pending=1` and arms an
    alarm; `alarm()` calls `PuzzleDO.solve` (path claim) and
    `LeaderboardDO.addScore`, then clears `pending`. The response carries
    `inserted` only: the path claim isn't known yet.
- Failure hooks: `?crash=1` makes the Worker answer 500 right after the first
  commit (B1, B2, B4); `/debug/fail/<slug>/<n>` and `/debug/pfail/<player>/<n>`
  make the next `n` alarm runs throw.
- Scripts (all in `spike-entity-dos/`): `bench.mjs` (all flows + reads),
  `bench-same.mjs`, `bench-hint.mjs`, `bench-create.mjs`, `failures.sh`,
  `burst-ext.mjs`, `burst-drain.mjs`, `cold.sh`. Reproduce:
  `cd spike-entity-dos && bun install && cf deploy`, then
  `node bench.mjs
  https://spike-entity-dos.skub.workers.dev 30`.

## Findings

**Latency.** A solve against one object costs ~41-50 ms (baseline GET 11 ms plus
~30 ms Worker-to-DO). The two DO-to-DO hops cost more than one:

- B1 returning: +~40 ms over the PuzzleDO-only floor (84 vs 41; 80 vs 45 when
  the same player and objects repeat), one more Worker-to-DO round trip.
- **A new player's `PlayerDO` is created on the request path in B1 and B4:** p50
  ~300 ms, p95 ~500 ms. Creating any DO costs ~250 ms (also for a new
  `PuzzleDO`), regardless of the hint. All of these were `idFromName` objects;
  the follow-up shows `newUniqueId` objects are created ~130 ms faster. p95 is
  above the 400 ms POST budget. B2 and B3 take it off the path.
- B3 and B2 match the floor (43-47 ms).
- B4 returning is 72 / 109 (the PlayerDO commit plus its alarm arming; the
  response doesn't wait for the forwarding). The same player repeatedly has a
  p95 of 127; the alarm runs inside the PlayerDO while it takes the next solve.
- Reads are the same one-DO-hop cost in A and B (~34 ms).

**Placement.** Unhinted, `PlayerDO` landed in AMS for most and ARN for some,
with the Worker at CPH; creation latency was the same as hinted. From here I
can't test the "near the player" benefit for a player on another continent: I
can only call from Denmark. Observable from the DO itself: `/cdn-cgi/trace`
`colo=`. A shared object (`PuzzleDO`, `LeaderboardDO`, `OneDO`) has one location
whatever the hint, so a player far from it pays that hop in B1/B3 (a fan-out hop
in the Worker, or in B3/B4's alarm, off the response path). B4's commit is the
only one near the player.

**What a solve response needs (from `deno/routes/puzzles/[slug]/index.tsx` POST
and `solutions/index.tsx`):**

- `saveSolution` returns `isNewPath`; it feeds
  `getSolveScore(puzzle, {moves,
  isNewPath, flash})`, which gives the stars:
  they are returned in the JSON celebration (`{ stars: kinds }`) and written
  into the progress/score cookie. So the **new-path star depends on the path
  claim** at response time.
- The 303 lands on `/puzzles/<slug>/solutions`, which reads the viewer's own
  solutions and the puzzle's top 6 path groups, and marks the viewer's path. If
  the claim hasn't landed, the viewer's group is missing (`getCanonicalGroup`
  returns nothing, so no `extraPath`).
- The high score is computed from this week's dailies' stars (`/highscore`), not
  read from the solve response; nothing in the solve response depends on the
  leaderboard.
- B4 does not know `isNewPath` when it responds. B1/B3 (and A) do, because the
  path claim is the first commit.

**Nothing lost.**

- Replay is safe in every flow; the second call is a no-op and nothing is scored
  twice.
- B1/B2: a crash between the PuzzleDO commit and the fan-out leaves Player and
  Leaderboard missing until _something replays the solve_. The offline outbox
  replays, but only if the client received no success (it got a 500 here). With
  `waitUntil` an isolate eviction before it finishes drops the work with no
  error to anyone.
- B3/B4: the outbox row and the alarm live in the object that took the commit,
  so a Worker dying after it changes nothing; failures inside the fan-out retry
  with back-off. Retries are capped (6): a handler that keeps failing for longer
  stops until the next `setAlarm`; the replay path in B3 (`solve` re-arms when
  unfanned rows exist) covers that. A catch-and-reschedule in `alarm()` is the
  documented fix and isn't built.
- A fan-out outbox in a shared object (B3) drains at ~30 new-player writes per
  second in this test (6 outgoing connections, ~250 ms to create each new
  `PlayerDO`). B4's per-player outbox drained 200 in 1.4 s.

**Hot shard (daily puzzle).** 300 concurrent POSTs on one puzzle and one week: 0
errors in B and A, ~0.9-1.1 s wall for all of them from one client, which is
limited by my own connection setup (a 300-connection burst once timed out at the
TCP level from here). From inside one Worker invocation: 1000 parallel solves on
one object took 3.7-4.8 s (≈210-270 solves/s) with 0 errors, for `PuzzleDO` and
`OneDO` alike. This is not a ceiling test: it shows that a burst of a few
hundred per second doesn't hit "overloaded"; the 1,000/s soft limit is
documented and not reached.

**Isolation (previews).** `spike-a` and `spike-b` previews
(`cf previews deploy --preview-name`): a solve through `spike-a` created rows in
that preview's `PuzzleDO`, `PlayerDO` and `LeaderboardDO` (awaited fan-out, the
player-first alarm, and the puzzle-first alarm all included); main and `spike-b`
saw none. `cf durable-objects namespaces list` shows one namespace per class and
per preview (`spike-entity-dos_spike-a_PuzzleDO`, ...), so a preview with N
classes adds N namespaces. DO-to-DO calls inside an alarm also stayed in the
preview, because they use `exports` too. `deleteAll()` per object still works
(it is per object; a "reset everything" must iterate: see below). Reset across
all objects wasn't built.

**Backup, import and listing.**

- There is an API:
  `GET /accounts/{id}/workers/durable_objects/namespaces/{ns}/objects`
  (`cf durable-objects namespaces objects list --id <ns>`; limit 10-10,000,
  cursor) returns `{id, hasStoredData}` per object
  ([API](https://developers.cloudflare.com/api/resources/durable_objects/subresources/namespaces/subresources/objects/methods/list/)).
- The ids are **hex ids, not names**: `idFromName` is one-way, so the slug, week
  or player id isn't recoverable from the list. `idFromString(hex)` gives a
  stub, and inside an object `ctx.id.name` returns the name (used in the spike).
  A backup that iterates the listing gets objects, not their keys.
- In the test the listing **lagged**: 573 → 661 → 974 objects over ~2 minutes
  for one namespace right after bursts, with the same cursor. A backup can't
  rely on it being complete for recent objects.
- The listing needs an API token. A Worker cron can't call it without a secret;
  the alternative is the app keeping its own registry (the names): puzzles are
  bundled (slugs known), weeks are computable, players are the open set (every
  player appears in some `PuzzleDO.solution`, or an index DO would be needed).
- Dump by iteration works inside the Worker: 1000 `PlayerDO.dump()` calls in one
  invocation took 4.3 s with no errors (6 outgoing connections at a time). At
  that rate 100,000 players is ~7 minutes of one invocation, so it would need
  chunking (a cron fan-out or a Queue).
- PITR is per object and 30 days; there's no cross-object consistent restore, so
  a restore of B is an object at a time.
- KV → SQL import: A is one DO with one stream of statements. For B an import
  must route every KV record to the right object (puzzle slug, player id, week),
  so each batch goes through RPC into many objects, with the solution id as the
  idempotency key. Not built or timed.

**Cold.** After 240 s idle, one `curl` (new TCP+TLS connection each), TTFB:
Worker only 46 ms; first leaderboard / path-groups / player-history read of an
existing object 87 / 81 / 76 ms, a second leaderboard read 61 ms. First awaited
solve (B1) with all three objects idle: 250 ms, the next 118 ms; a B3 solve
after another 240 s idle: 159 ms. A cold read costs ~+25 ms over a warm one; the
first object _creation_ is the expensive step (~250 ms, above). First requests
right after deploy are in the 200-600 ms range ("first=" in `bench.mjs`).

## Cost (estimates; formulas, not measurements)

Assumes today's traffic is tiny (well under the included amounts: every row
below is $0 beyond the $5 base) and a 100k-solve day for the large case, i.e. 3
M solves per month, no caching of reads.

- **Requests.** A: 1 DO request per solve. B1: 3 (Puzzle, Player, Leaderboard).
  B3: 3 plus an alarm invocation (~4). B4: 1 + alarm + 2 forwarded (~4). Per 3 M
  solves: A 3 M, B ~9-12 M requests. Beyond 1 M at $0.15/M: A ~$0.30, B
  ~$1.20-1.65 per month.
- **Rows written** (schema guess, not measured; index updates count): ~6 per
  solve in A, ~12-14 in B. 3 M solves: A ~18 M, B ~36-42 M, both under the 50 M
  included. The alarm adds one row per `setAlarm`.
- **Duration:** a call that takes ~30-50 ms of wall time bills that time at 128
  MB; idle-and-hibernateable isn't billed. 3 M × ~4 calls × ~40 ms × 0.128 GB ≈
  60 k GB-s, under the 400 k included. An object kept busy by `waitUntil` or an
  in-flight RPC chain is billed for it.
- **Storage:** a few hundred bytes per solution; 3 M solves a month is on the
  order of a GB, within the 5 GB included for A and B alike.
- **D1 (C):** same row prices, no duration or request charge for the database
  itself; Worker requests are billed separately as always. At these volumes it's
  also under the included amounts.

## What this doesn't cover

- C wasn't built; its latency and replica lag are from the docs only.
- Placement for a player on another continent; all calls came from Denmark.
- A real ceiling for one object (1,000/s); the client was the limit.
- Rows written per solve weren't measured (`rowsWritten` is on the cursor).
- The edge cache in front of reads (design.md/architecture.md Caching; since
  dropped, decision 68), so the read numbers are uncached DO reads.
- B4's result page: the solutions page and the new-path star would need either
  an eventual view or a path-claim answer in the response.

## Gotchas

- `INSERT OR IGNORE` also ignores `NOT NULL` violations. A fan-out row with a
  missing `slug` was silently dropped (the board had the row, the player didn't)
  until the inserts became `ON CONFLICT DO NOTHING`. Same hazard for any
  idempotent insert in the real store.
- An alarm that handles a batch must re-arm itself while rows remain (the first
  version stopped after 100 and left 100 of 300 unfanned).
- `cf deploy` for a plain Worker needs `vite` and `@cloudflare/vite-plugin` in
  `package.json` even with no framework ("No Cloudflare dev server is
  installed").
- New workers.dev Worker: 1-2 minutes of TLS/404 errors before it serves, as in
  the earlier spike.
- `ctx.id.name` is available inside a DO created by name.

## Recommendation (facts, not the design call)

What the numbers and checks show:

- On latency, A, B2 and B3 are the same (41-47 ms warm); B1 costs +~40 ms
  returning and ~300 ms (p95 ~500 ms, over the 400 ms budget) for a new player;
  B4 has the same new-player cost.
- On "nothing lost", B1/B2 depend on the client replaying; B3/B4 don't (checked
  by simulated crash and failing alarms).
- Everything shown right after a solve (stars, the viewer's path on the
  solutions page) depends on the path claim, which is why only B1-B3 answer it
  synchronously.
- A hot daily puzzle on one object showed no errors at 300 concurrent and ~250
  solves/s sustained from one Worker. The documented ceiling is ~1,000 req/s per
  object and 10 GB.
- B's costs are on operations: backup needs an own registry of names (the
  listing API returns hashed ids and lags), PITR is per object, an import fans
  out across objects, and previews add a namespace per class.
- Cost at today's traffic and at ~100k solves a day is within the included
  amounts for A and B, by the estimates above.

Open questions:

1. Is the new-path star (and the viewer's path on the solutions page) allowed to
   arrive late? It decides whether B4 is possible.
2. Is a ~300 ms p50 / ~500 ms p95 first solve for a new player acceptable, or
   should the `PlayerDO` be created off the response path (B2/B3)?
3. What would the player-near placement buy for non-EU players, given the shared
   objects stay in one place? Not measured here.
4. C needs its own build and measurement if it stays in the comparison.

## Cleanup

Created: Worker `spike-entity-dos` (classes `PlayerDO`, `PuzzleDO`,
`LeaderboardDO`, `OneDO`, with ~4,000 small objects in them), previews `spike-a`
and `spike-b` (their own namespaces per class). Deleted with
`cf previews delete spike-a|spike-b --worker spike-entity-dos --force` and
`cf workers delete spike-entity-dos --force`. Verified: `cf workers list` and
`cf durable-objects namespaces list` return `[]`, and the three workers.dev URLs
answer 404. No secrets, KV, queues, D1, routes, DNS or domains were created.

## Follow-up: refined puzzle-first design (2026-11-29)

Same Worker, new classes in `spike-entity-dos/src/v2.ts`, routes under `/v2`.
Scripts: `bench-v2.mjs` (`create`, `solve`, `week`), `bench-v2-delay.mjs`,
`failures-v2.sh`. All numbers: Denmark to the deployed Worker, same method as
above (Node `fetch`, one kept-alive connection, sequential, TTFB in ms), unless
marked local.

Design measured: `Puzzle2DO` (per slug) is the commit point; `Player2DO` and one
`HighscoreDO` (`"all"`) are projections fed by an outbox flag + alarm; `One2DO`
is option A with the same scoring in one transaction. Kinds are a bitmask (1
solved = 10 points, 2 optimal = 20, 4 new path = 10).

### 1. Creation latency (never-seen object, `ProbeDO`, 60 of each, interleaved)

`idFromName(x)` vs `idFromString(newUniqueId().toString())`, with and without
`locationHint: "weur"`. "ping" = first call is a no-op method; "ping+write" =
first call creates a table and inserts a row. Each name/id is used once. Client
= TTFB of the whole request (Worker at CPH); in-Worker = time of the awaited RPC
inside the Worker.

| First call                      | `idFromName` | `idFromName` + hint | `newUniqueId` + `idFromString` | `newUniqueId` + hint |
| ------------------------------- | ------------ | ------------------- | ------------------------------ | -------------------- |
| ping, client p50 / p95          | 228 / 421    | 225 / 462           | **90 / 133**                   | **88 / 201**         |
| ping, in-Worker p50 / p95       | 208 / 308    | 205 / 332           | **76 / 95**                    | **75 / 167**         |
| ping+write, client p50 / p95    | 249 / 509    | 250 / 364           | **128 / 176**                  | **131 / 219**        |
| ping+write, in-Worker p50 / p95 | 236 / 331    | 234 / 322           | **115 / 159**                  | **119 / 204**        |

- A never-seen `idFromName` object costs ~130-140 ms more than a never-seen
  `newUniqueId` object; the hint changes nothing in either case.
- A call to an already existing object is ~34 ms in-Worker (earlier section), so
  a `newUniqueId` object's first call costs ~+40 ms (ping) or ~+80 ms (write) on
  top of that.
- A run of this before the corrected one reused the same names in the ping and
  write passes and gave ~52 ms for the "write" `idFromName` case (those objects
  already existed). The table above uses distinct names per pass.

### 2. Real-scoring solve, 200 samples interleaved with option A

`Puzzle2DO.solve` is one `transactionSync`: insert (`ON CONFLICT DO NOTHING` on
the client id), claim the path
(`INSERT ... ON CONFLICT DO UPDATE ...
RETURNING first_id`), compute the
player's best kinds from their rows, set `pending=1` and the row's `best`.
`setAlarm(Date.now())` is called straight after the transaction, before any
await, and awaited only for the output gate. `One2DO.solve` does the same
scoring plus the projections (player best, all-time score upsert) in the same
transaction. The response doesn't wait for the projections in B.

| Solve POST, real scoring    | A: one DO | B: PuzzleDO commit                     |
| --------------------------- | --------- | -------------------------------------- |
| new player, p50 / p95       | 44 / 50   | 43 / 46 (47 / 54 in the first run)     |
| returning player, p50 / p95 | 43 / 46   | **72 / 97** (65 / 77 in the first run) |

Projection (PlayerDO + HighscoreDO) delivery, created to delivered in the first
run (400 rows): p50 211 ms, p95 570 ms, max 744 ms. Final state: 400 rows, 0
pending, the player's score 40, highscore 40.

The returning-player gap in B was reproducible (two runs, 60-72 vs 43-46) and
isolated with a second interleaved run of four variants (200 each, same puzzle
series per variant):

| Variant                                         | new player p50 / p95 | returning player p50 / p95 |
| ----------------------------------------------- | -------------------- | -------------------------- |
| A (one DO)                                      | 46 / 52              | 45 / 51                    |
| B, `setAlarm(now)` after the commit             | 46 / 49              | 60 / 67                    |
| B, no alarm at all (rows stay pending)          | 45 / 51              | 44 / 49                    |
| B, `await getAlarm()` first, set only when null | 46 / 51              | 75 / 84                    |
| (earlier run) B, `setAlarm(now + 100 ms)`       | 99 / 105             | 133 / 228                  |

With no alarm the commit costs the same as A, so the extra ~15 ms (returning) is
the alarm running alongside the next solves (its own writes: the run counter,
the `delivered` update); `getAlarm()` first adds another ~15 ms on top. The
future-dated alarm was the slowest. Not isolated further: whether the cost is
the output gate waiting on the alarm's writes.

**Weekly board, 7 `PuzzleDO`s in parallel**, 1,000 rows each (5,600 distinct
players), merged in the Worker, 200 samples:

| Read                                                            | p50 / p95 | Note                                                |
| --------------------------------------------------------------- | --------- | --------------------------------------------------- |
| B: 7 PuzzleDOs `weekPoints()` in parallel + merge in the Worker | 60 / 65   | each DO returns all its players' points (~800 rows) |
| A: one query over the same 7,000 rows (`GROUP BY` twice)        | 43 / 52   | one DO                                              |

Both return the top 10 (469 / 539 bytes). The cost in B is the per-DO payload
(every player's points per puzzle); it was not tested above ~1,000 rows per
puzzle.

### 3. Alarm exhaustion

`Puzzle2DO.alarm()`: per row `try/catch` (attempts, `last_error`), never throws,
re-arms to `MIN(next_at)` of deliverable rows with its own back-off
(`min(500 ms * 2^(attempts-1), 4 s)`), marks `dead=1` at `max_attempts` (20 by
default, 3 in the dead test). The constructor re-arms if pending rows exist and
no alarm is set. The projection targets throw on request: `PlayerDO` n times,
then `HighscoreDO` n times.

| Check                                                                          | Result                                                                                                                                                                    | Where                            |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Target fails 9 times in a row (PlayerDO x4, then HighscoreDO x5), no new solve | `attempts` rose to 9, then the row delivered by itself: 29 s after the POST (deployed) / 31 s (local). Final: pending 0, player score 40, highscore 40, `last_error` kept | deployed + local                 |
| Replay the same solve, then a second solve on the same puzzle                  | `inserted:false`; second solve `kinds:3, best:7`; player score stayed 40; `applied` counted distinct solution ids (1 then 2)                                              | deployed + local                 |
| `max_attempts` 3, target always failing                                        | `attempts` 3, `dead=1`, no more alarm runs (`alarm_runs` stayed 3 for 20 s). `revive()` + failures cleared: delivered immediately, score 40                               | dead part deployed; revive local |
| Pending row, alarm deleted, DO aborted (`ctx.abort()`), next request wakes it  | The constructor re-armed the alarm and the row delivered ~3 s later                                                                                                       | local only                       |
| `deleteAll()` with an alarm 5 s away                                           | `getAlarm()` before: set; after `deleteAll()`: `null`; no alarm run in the next 9 s                                                                                       | local only                       |

The deployed run stopped at the revive step: the account's Durable Objects free
tier rows-written cap (100,000 per day) was exhausted by the benchmarks, and
every call to a DO answered "Exceeded allowed rows written in Durable Objects
free tier". The remaining checks ran in local workerd (`vite dev` on port 4414,
stopped afterwards), which runs the same DO and alarm code but is not
Cloudflare's production storage; the `deleteAll()`-vs-alarm result in particular
is local-only and the docs say to call `deleteAlarm()` explicitly
([storage API](https://developers.cloudflare.com/durable-objects/best-practices/access-durable-objects-storage/)).

### Follow-up cleanup

Created: nothing beyond the Worker `spike-entity-dos` (redeployed; new classes
`Puzzle2DO`, `Player2DO`, `HighscoreDO`, `One2DO`, `ProbeDO` added to the
existing ones, plus ~14,000 seeded rows and ~2,500 small objects). Deleted with
`cf workers delete spike-entity-dos --force`. Verified: `cf workers list` and
`cf durable-objects namespaces list` return `[]` and the workers.dev URL answers
404. No previews, secrets, KV, queues, D1, routes, DNS or domains.
