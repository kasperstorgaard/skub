# Design

How we currently think Skub should be built. Non-binding: a PR may take another
approach if it meets the [rules](architecture.md). Mechanisms, libraries,
versions, sizes, timeouts and cadences live here; the rules state the outcomes.
Each section names the rules it serves by ID. Reasons and rejected options are
in [decisions.md](decisions.md); the order of work in [rollout.md](rollout.md).

## At a glance

| Concern        | What we use                                                                                                                                        |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime + host | Cloudflare Workers (workerd). One Worker serves everything.                                                                                        |
| Store          | One SQLite-backed Durable Object (DO), `locationHint: "weur"`                                                                                      |
| Framework      | Astro 7.4+ + `@astrojs/preact` + `@astrojs/cloudflare` 15 (beta). Thin `.astro` page shells, TSX components and islands.                           |
| Client state   | Preact islands + signals. One island root per page that has shared state. Independent page sub-states in query params (`?hint=1`). `ClientRouter`. |
| Puzzles        | Bundled at build time as a generated module                                                                                                        |
| Static assets  | Workers Static Assets                                                                                                                              |
| Offline        | Hand-written service worker: caches Home and a small set of puzzle pages per visit; queues offline writes in IndexedDB and answers 202.            |
| Caching        | Edge cache for shared DO query results. Static pages prerendered. Early Hints. Prefetch.                                                           |
| Solver         | TypeScript, in the browser only, in a Web Worker started by the page                                                                               |
| Cron           | Cron Triggers: hourly backup; the import cron until the switch                                                                                     |
| Observability  | OTLP export to an external backend. PostHog via `waitUntil`, `/ph` proxy.                                                                          |
| Platform CLI   | `cf` with `cloudflare.config.ts` and `@cloudflare/vite-plugin` v2. No Wrangler.                                                                    |
| Toolchain      | Bun (installs, scripts, `bun test`, Playwright), Node ≥ 22.18 for Astro, Vite 8, Oxlint + Oxfmt, TypeScript 7                                      |
| Previews + e2e | One Worker Preview per branch, each with its own DO storage. `@playwright/test` against it.                                                        |

## Invariants

Serves I1–I7.

- **I1:** the store-backed pages go through the edge cache where shared (C1).
  Only those page files and the middleware import `db/` (lint, step 2).
- **I3:** replay safety is a client-made id plus a unique index.
- **I4:** the offline write queue is in IndexedDB. The lint is
  `no-restricted-globals`/`no-restricted-properties` on `localStorage` and
  `sessionStorage`.
- **I6:** the offline set, the service worker precache and the build manifest
  are the surfaces to check. The manifest is assets only.

## Runtime and host

Serves R1–R3.

- The DO is a class in the same codebase, exported from `src/worker.ts` next to
  the Astro adapter's `handle()`. There is no Node server.
- The env module in `src/server/` has an explicit app-environment flag in place
  of today's `isDev` ("not on Deploy"). The `game/` lint bans `process.env`,
  `Deno.env`, `Bun.env`, `import.meta.env` and `env` from `cloudflare:workers`.
- Secrets are Worker secrets. `COOKIE_SIGNING_KEY` is the same key the Deno app
  uses.
- Workers limits: 128 MB memory per isolate, 30 s CPU by default (max 5 min),
  10k subrequests. Cron triggers on hourly or slower schedules get 15 min CPU.
- Temporal: Bun has it natively; workerd gets a polyfill if it lacks it (pending
  the Astro spike).
- `node:zlib`, used for the progress cookie, runs under `nodejs_compat`. A
  runtime dependency to confirm in the Astro spike.

## Store

Serves S1–S4. One SQLite-backed Durable Object is the whole database.

- **Reaching it (S1):** through `exports.Store` from `cloudflare:workers`, never
  a named binding: a named binding shares the main Worker's storage with every
  preview
  ([decision 52](decisions.md#52-reach-the-do-through-exports-previews-through-cf-previews)).
- **Solve (S2):** one `transactionSync`: insert the solution (a unique index
  dedups), claim the path, award the score. No versionstamps.
- **Interface (S3):** `exec(sql, ...params)`, with typed SQL helpers on top or
  Drizzle's durable-sqlite driver (open). Tests run on in-memory `bun:sqlite`.
- **Migrations:** the schema version lives in a `schema_version` table. DO
  SQLite refuses `PRAGMA user_version` (`SQLITE_AUTH`). `deleteAll()` drops the
  tables too, so migrations run again after a reset.
- **Placement:** `locationHint: "weur"`, set on first get. Objects never move.
  No replication. The spike's DO landed in AMS, 22-25 ms over a plain GET from
  Denmark; warm GET + 1 DO read p50 40 ms, POST + 1 DO write p50 37 ms
  ([spike](spikes/astro-workerd.md#round-trips-deployed-from-denmark-edge-cph-do-in-ams)).
- **Tables:** user, solution, score, user_score, feedback, rating and auth.
  - The user row holds the editor draft in a `draft` column.
  - Path groups are a SQL query over solutions.
  - The high score is a ranked SQL query over scores.
  - The auth tables keep the Auth0 `sub` → `userId` mapping, auth sessions, and
    `oauth_state` with an `expires_at` column that is checked on consume.
- **Limits:** 10 GB per object, ~1,000 req/s soft limit per object. Skub's write
  rate is far below that. If a measured limit appears, shard: drafts first, then
  by puzzle.

## Framework and rendering

- F9 today: there are no retro themes; a player whose saved theme was a retro
  one falls back to skub, the existing fallback.

Serves F1–F9.

- **Astro 7.4+** with `@astrojs/preact` and `@astrojs/cloudflare` 15 (beta).
  Astro 6's adapter only supports Wrangler and Vite plugin v1. Workerd runs in
  dev, prerender and production. Warm SSR of a puzzle page takes 2–4 ms.
- **Pages (F1):** `.astro` shells; components and islands stay TSX.
- **Island root (F2):** Astro islands don't share signals, so the puzzle page
  has one island root that owns the signals and renders the board and dialogs as
  ordinary children. The build check counts island roots per page.
- **Moves (F4):** `history.replaceState` plus a signal. A `ClientRouter` swap
  per move would remount the board island.
- **Prerendering (F6), bundling (F7):** puzzles are a generated module;
  `danish-names.json` loads the same way.
- **Play next (F8):** the server renders the pseudo-random recommendation as
  `/puzzles/<slug>`, not a link to the `/puzzles/recommended` redirect.
- **Themes (F9):** skub, dracula, acid, catppuccin, solarized-light, ember and
  high-contrast.
- **Astro Actions are not used.** Writes are plain endpoints (W1).
- **One Preact instance** needs `resolve.dedupe` plus `optimizeDeps.include`.
  The JSX setting must apply to the server environment too.
- **`ClientRouter` (F5)** handles client navigation and view transitions. It
  replaces Fresh Partials, and its fetches go through the service worker. Skub's
  own `?dialog=` router is gone
  ([decision 59](decisions.md#59-pages-have-sub-states-not-dialogs)); sub-state
  params are read by the page's state function (A6) and the island. What it
  needs:
  - Keep `history.state`; never write `{}`.
  - Unmount islands on `astro:before-swap`. Open bug: back navigation hits a
    stale island (`Invalid move`).
  - `ClientRouter` drops `data-js` on swap; the layout sets it again.
  - If the port keeps `data-router` links: listen for clicks on `document` in
    the capture phase so `ClientRouter` leaves them alone, and make `useRouter`
    ignore other pathnames.

## Write model

Serves W1–W3. The island submits through `submitForm()` (the same `FormData` as
the no-JS form POST). The replay is the outbox's.

## Client/server alignment

Serves A1–A7.

- **A1:** the shared helper is `submitForm()`. Offline, the service worker
  answers 202 Queued instead of the 303 and `submitForm()` stays in place.
- **A2:** a signal may mirror the URL; the hint count is server-rendered into
  props, not mirrored in a signal.
- **A4:** `derivePlayState(url, puzzle)` for moves, board and solved.
- **A6:** `getPuzzleState(url, player)` in `game/`.
- **A7:** an action's `redirect(input)` in `game/actions/`.
- **Celebration stars** come from the progress cookie on the next render, not
  from redirect params.
- **Moves don't navigate** (F4).
- The service worker doesn't compute redirects; A7 stays good practice for the
  server.

## Offline

Serves O1–O14. Offline, the player stays where they are. Pages are always the
server's HTML; the service worker caches them and queues writes, and never
renders, redirects or sets cookies (I5). Spike:
[offline-sw](spikes/offline-sw.md).

### Service worker

Serves O1–O3.

- **Worker:** hand-written, ~215 lines, 2.6 KB gz; not Workbox, not
  `@vite-pwa/astro`. The build manifest is a build-time Vite plugin that emits
  the hashed assets and a build version, inlined into `sw.ts`: assets only, no
  puzzles (I6). The service worker bundles `game/`; the layers (CD1) keep
  server-only code out of it.
- **Offline set (O1):** chosen on the first page load of the day: 10 random
  released puzzles the player hasn't solved, plus the daily puzzle. No
  handpicked list: the tutorial covers a new player's start and is cached with
  the first set. The set lives in a small signed cookie and the page lists the
  slugs.
- **Caching (O2):** on install, precache `/` and every hashed asset of the
  build. Then the pages in the offline set (~10 × ~6 KB gz ≈ 60 KB per visit) in
  the background, the ones it doesn't have yet. Only when idle and on good
  connections, never on Save-Data. The page calls `navigator.storage.persist()`
  once filled; it's Window-only. Pages accumulate across visits, capped at 50
  puzzle pages: over the cap, solved puzzles are dropped first, then the oldest.
- **Assets** are cache first, matched with
  `cache.match(request, { ignoreVary: true })`. Workerd sends `Vary: Origin` on
  `/_astro/*` and module scripts are CORS requests, so without it islands on
  cached pages never hydrate offline.
- **Builds (O3):** every page carries an `x-build` header; the per-build asset
  lists live in IndexedDB and are pruned on activate. Pages refresh lazily after
  a deploy: on visit, when the offline set lists them.
- **Updates:** an hourly `registration.update()`, and a full reload when
  `x-build` changes during a `ClientRouter` swap. Navigate-mode POSTs (forms
  sent before hydration) go straight to the network.

### Navigation

- O5 today: a global offline overlay dialog opens over the current page
  ("Waiting for connection…" plus a "Play offline" call to action). If the
  request completes, the navigation continues and the overlay closes.

Serves O4–O6. Network first: the cached copy is served on failure or after ~400
ms. The offline overlay opens when the request fails or is still pending after
~3 s.

### Offline Home

- O7 today: Home with the offline flag dims links whose target isn't cached
  (most of the archive) and shows a quiet "N solves will sync when you're back".
  When online again it offers to return; "back home" drops the flag.

Serves O7. Offline Home is `/?offline&return=<url>`; the service worker serves
cached Home for it, matched ignoring the query. Cached links are checked via
`caches.keys()`. `return` lives in the URL, so opened online `/?offline` renders
normal Home and still offers the dialog.

### Writes

- O8 today: one action descriptor per write in `game/actions/`, with its path,
  form parsing, redirect target (used by the server only) and an `offline` flag.
  The service worker's allowlist is derived from the `offline` ones.

Serves O8–O13.

- The action descriptor has `path`, `parse(form)`, `redirect(input)` and an
  `offline` flag. Server routes use `parse` and `redirect`. The service worker
  derives its allowlist from `actions.filter((a) => a.offline)` and runs the
  cheap shared validity check (e.g. `isValidSolution`) before queueing.
- A write gets a ~5 s timeout before it's treated as offline, because tunnels
  hang rather than fail. The service worker queues the request (method, URL,
  body, id) in IndexedDB via `idb-keyval` and answers 202 Queued. `submitForm()`
  stays on the page and switches to the outcome state in place.
- Replays are idempotent (client-made id plus unique index). They are triggered
  by the page relaying the `online` event, `visibilitychange` (for iOS), any
  successful request draining the queue first, and Background Sync
  (Chromium-only bonus). They use `redirect: "manual"`, so the write's 303 comes
  back as `opaqueredirect`, which counts as success. A 2xx or the 303 clears the
  entry, 4xx drops it, a network error or 5xx keeps it.
- Browsers ignore `Set-Cookie` on synthetic responses (O12).
- After a sync the service worker messages open pages (O13).
- No cross-page pending overlay for now. Other cached pages show stale progress
  until the next online render.
- Path claims go by server receipt. A late solve quietly misses the claim.

### Offline solution dialog

Serves O14. The placeholder stars are dashed outlines or question marks; the
final look is decided in the build.

## Caching and prefetch

Serves C1, C2.

- Puzzle and archive pages aren't edge-cached. Warm SSR is 2–4 ms, so
  HTMLRewriter isn't needed. They render from bundled data and cookies, with no
  store call (I1).
- The Worker's Cache API holds the top high score entries with names, and each
  puzzle's path groups, for 30–60 s with stale-while-revalidate.
- `/highscore` and the solutions pages add the viewer's own row (from cookies)
  or solutions (a direct DO read, never cached).
- A solve deletes that puzzle's cached entry (Cache API `delete`) in its colo.
  The player's next request usually hits the same colo. Other players may lag by
  up to the TTL.
- Early Hints for CSS and fonts.
- Prefetch of the likely next page: the next released puzzle, the archive, and
  the solutions page after a solve. Astro prefetch (hover, viewport) or
  Speculation Rules (open).
- Speed Brain doesn't prefetch Worker routes, so it isn't relied on.

## Solver

Serves SV1–SV7.

- **Runtime (SV1, SV7):** a Web Worker started by the page; the editor solves in
  the same one, by messages. There is no `POST /api/solve`.
- **Loading (SV2):** lazy-loaded when a hint is requested or the editor opens;
  precached by the service worker for offline use. It doesn't count against the
  puzzle page's JS budget ([mission](mission.md)).
- **Hint (SV3):** the hint POST sets the hint-count cookie; offline it answers
  202 and stays in place, queued like the others.
- **Language:** TypeScript, no Rust. `game/solver.ts` already packs states into
  typed arrays with a number-based visited set. Phones are limited by speed, not
  memory, and WASM's likely 1.5–2× wouldn't change which positions get a hint
  ([solver spike](spikes/solver-budget.md)).
- **Hint controls without JS (SV6):** hidden under `noscript:`.

Budgets (SV5):

| Use                     | States | Cost                                                                                    |
| ----------------------- | ------ | --------------------------------------------------------------------------------------- |
| Hint, phone and offline | 500k   | ~0.6–1 s, ~40 MB on a phone; covers ~93% of start and off-track positions, all mid-game |
| Hint, desktop           | 3M     | ~1.5–2 s, ~165 MB; ~99%                                                                 |
| Editor, desktop         | 3M     | ~1.5 s, ~160 MB                                                                         |
| Editor, phone           | 1M     | ~70 MB                                                                                  |

The page also stops the worker after ~1.5 s, so slow devices give up on time
rather than state count. The old 7M hint budget is dropped.

- **Big boards may fail.** The state key is exact only up to 8 pieces: Ulf (28
  pieces) hits the time stop and Nis (15) may get an approximate hint. Accepted
  as an edge case ([decision 51](decisions.md#51-big-boards-may-fail-hints)).

## Toolchain

Serves TC1, TC2.

- Bun for installs, scripts and `bun test`; Vite 8, Oxlint + Oxfmt (Oxfmt
  formats the whole app), TypeScript 7 (`tsc`). Vitest is the fallback runner.
- `web/` has its own `package.json`, `bun.lock` and `tsconfig.json`. Nothing is
  shared with the Deno app's `deno.json`.
- Playwright and Oxlint always run as `bunx --bun`.
- Astro runs on Node ≥ 22.18 (dev, build, preview): `@cloudflare/config` refuses
  to load `cloudflare.config.ts` under Bun. Bun handles installs, `bun test`,
  scripts and Playwright. The Astro build runs in CI from step 2.
- Test asserts come from `@std/assert`, through the JSR mirror in `.npmrc`.
- `.astro/` stays gitignored (TC2): Astro runs `astro dev` detached when it
  detects an agent, and `.astro/dev.log` dumps the whole environment.

## Code

Serves CD1–CD7. The rules run as the pinned Oxlint plugin `web/plugins/skub.ts`;
the layer table is in [architecture.md](architecture.md#code) and details in
[`web/CLAUDE.md`](../../web/CLAUDE.md).

| Rule | Lint                                                              |
| ---- | ----------------------------------------------------------------- |
| CD1  | `no-restricted-imports`                                           |
| CD2  | `skub/use-hash-alias`, `skub/import-order`                        |
| CD3  | `import/no-cycle`                                                 |
| CD4  | `complexity`, `max-depth`, `max-lines-per-function`, `max-params` |
| CD5  | `skub/kebab-filenames`                                            |
| CD6  | `skub/single-export`, `skub/export-matches-filename`              |
| CD7  | `skub/disable-needs-reason`                                       |

## Tests

Serves UT1–UT7, ET1–ET6.

| Rule | Lint or gate                                                                                                                        |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------- |
| UT1  | `skub/test-single-assert`                                                                                                           |
| UT2  | `skub/test-top-level`, `skub/test-no-helpers`, `skub/test-unit-imports` (`bun:test`, `@std/assert`), `skub/test-imports-own-module` |
| UT3  | `typescript/consistent-type-assertions`, `typescript/no-non-null-assertion`                                                         |
| UT4  | `skub/no-mocks`, `skub/no-component-tests`                                                                                          |
| UT5  | `skub/game-has-test`                                                                                                                |
| UT6  | coverage gate in `bunfig.toml`                                                                                                      |
| ET1  | `skub/e2e-page-structure`                                                                                                           |
| ET2  | `skub/e2e-role-locators`                                                                                                            |
| ET3  | two Playwright projects, `mobile` (WebKit, JS on) and `desktop-nojs` (JS off)                                                       |
| ET4  | `skub/no-mocks` (`setOffline` is fine)                                                                                              |
| ET5  | `select-e2e`                                                                                                                        |

## Platform CLI, previews and e2e

Serves PV1–PV4.

- `cf` with `cloudflare.config.ts` and `@cloudflare/vite-plugin` v2 builds, runs
  dev in workerd and deploys. No Wrangler: the custom entrypoint, the SQLite DO,
  `nodejs_compat` and secrets all live in `cloudflare.config.ts`, and the
  adapter doesn't read `wrangler.*`. The adapter's auto-added `SESSION` and
  `IMAGES` bindings are turned off.
- Previews: `cf previews deploy --preview-name <branch>`, at
  `<branch>-<worker>.skub.workers.dev`. Because the DO is reached through
  `exports`, not a named binding, each has its own storage (S1). KV, D1 and R2
  are shared unless bound separately.
- The e2e reset is `deleteAll()` on the preview's DO, behind the e2e secret. It
  is exercised on every preview by the e2e run.
- `web/`'s e2e copy runs on `@playwright/test` under Bun with the base URL as
  config.
- Size budgets (PV4): JS ≤ 40 KB gz on the puzzle page (the lazy-loaded solver
  excluded) and ≤ 25 KB on home; CSS ≤ 16 KB gz for the entry and ≤ 6 KB per
  theme; the service worker adds ≤ 5 KB gz to the puzzle page and nothing to
  home before install.
- Budgets GET TTFB ≤ 150 ms warm from EU and solve POST ≤ 400 ms are checked by
  hand before the switch (step 7). Measured on workers.dev from Denmark: met
  (GET + 1 DO read p95 67 ms; POST + 1 DO write p95 61 ms, budget 400 ms). Cold
  first DO read 336 ms after deploy, 104 ms after 150 s idle. Single machine
  ([spike](spikes/astro-workerd.md#round-trips-deployed-from-denmark-edge-cph-do-in-ams)).

## Observability

No rules.

- Tracing uses `@opentelemetry/api` in code, exported over OTLP (HTTP/JSON) to
  an external backend (open); PostHog takes logs, not traces.
- Product analytics is server-side `posthog-node`, flushed with `ctx.waitUntil`;
  the `/ph` proxy stays.
- Backup: an hourly Cron Trigger writes a backup to GCS or R2 (open).

## Repo layout

Serves I7. Until cleanup the repo is a temporary monorepo (see
[rollout.md](rollout.md#repo-shape)):

- The new app is `web/`, beside the Deno app in `deno/`. Its source is under
  `web/src/`. Nothing imports across `deno/` and `web/`.
- `web/` copied `game/` and the portable parts of `lib/` from the Deno app and
  owns them; components and islands are ported with their flow. The puzzle
  corpus and `candidates/` are the only single-copy items until cleanup, and the
  build bundles puzzles from `../deno/static/puzzles`.
- After cleanup `deno/` is gone and `web/` keeps its name.

## Authoring tool

Serves AU1. The puzzle authoring tool is a set of dev-only pages in the new app.

- Writes go through a dev-only Astro integration on the `astro:server:setup`
  hook, providing the save and promote endpoints. It runs in the Vite dev
  process on the host, not in workerd, and writes `candidates/*.md` and
  `static/puzzles/*.md` (in `deno/` until cleanup). The contract with the player
  app is the puzzle `.md` format and `game/`.
- Scope: candidates, scoring, the metric catalog, calibration scripts, the
  `/candidates` pages and the promote flow. Astro renders them, reusing the
  player app's components. Retired when community submissions replace it. It is
  ported before the switch, in rollout step 4. Until then it runs locally on the
  Deno/Fresh app.

## Parked

- **View transitions.** `ClientRouter` brings them; the design is decided later.
  Ideas already in TODO.md: zoom into the board page, and the puzzle card's
  thumbnail morphing into the board. Moves never navigate, so there are no
  transitions per move. Nothing in the port should block them: keep stable
  element identities for the board and thumbnails.

## Open

- SQL access: typed helpers or Drizzle's durable-sqlite driver.
- Backup target: GCS or R2.
- OTLP backend.
- Prefetch mechanism: Astro prefetch or Speculation Rules.
