# North star architecture

The architecture counterpart of the [mission](mission.md): where Skub is
heading, described as if it exists. The port lays its foundations; the switch is
a milestone on the way, not the end. Every PR is reviewed against this doc.
Reasons and rejected options live in [decisions.md](decisions.md); the order of
work lives in [rollout.md](rollout.md).

## How to read the rules

Normative statements are numbered rules with stable IDs (section prefix plus
number, e.g. `S2`, `A6`) that other docs and reviews cite. Prefixes: `I`
invariants, `R` runtime, `S` store, `F` framework, `W` write model, `A`
alignment, `O` offline, `C` caching, `SV` solver, `TC` toolchain, `CD` code,
`UT` unit tests, `ET` e2e tests, `PV` platform and previews, `OB` observability,
`L` repo layout, `AU` authoring. Tables, measurements, Parked and Open are
descriptive.

Each rule ends with its enforcer: _lint_ (an Oxlint rule, `bun run lint`),
_coverage gate_ (`bunfig.toml`), _build check_ (on the build output, in CI),
_unit test_, _e2e_, _ci_ (another CI job) or _review_. An enforcer not built yet
names its step in the [rollout](rollout.md); until then the rule is held by
review. A new rule lands with its existing violations grandfathered
([harness.md](harness.md#grandfathering)).

## At a glance

| Concern        | What we use                                                                                                                                                                                                                  |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime + host | Cloudflare Workers (workerd). One Worker serves everything.                                                                                                                                                                  |
| Store          | One SQLite-backed Durable Object (DO), `locationHint: "weur"`                                                                                                                                                                |
| Framework      | Astro 7.4+ + `@astrojs/preact` + `@astrojs/cloudflare` 15 (beta). Thin `.astro` page shells, TSX components and islands.                                                                                                     |
| Client state   | Preact islands + signals. One island root per page that has shared state. Independent page sub-states in query params (`?hint=1`). `ClientRouter`.                                                                           |
| Puzzles        | Bundled at build time as a generated module                                                                                                                                                                                  |
| Static assets  | Workers Static Assets                                                                                                                                                                                                        |
| Offline        | Hand-written service worker: caches Home and a small set of puzzle pages per visit (cap 50); queues offline writes in IndexedDB (`idb-keyval`) and answers 202, so the player stays in place. Offline Home, no offline page. |
| Caching        | Edge cache for shared DO query results. Static pages prerendered. Early Hints. Prefetch.                                                                                                                                     |
| Solver         | Runs only in the browser, in a Web Worker started by the page. TypeScript or Rust → WASM, decided by a spike.                                                                                                                |
| Cron           | Cron Triggers: hourly backup; the import cron until the switch                                                                                                                                                               |
| Observability  | OTLP export to an external backend. PostHog via `waitUntil`, `/ph` proxy.                                                                                                                                                    |
| Platform CLI   | `cf` with `cloudflare.config.ts` and `@cloudflare/vite-plugin` v2. No Wrangler.                                                                                                                                              |
| Toolchain      | Bun (installs, scripts, `bun test`, Playwright), Node ≥ 22.18 for Astro, Vite 8, Oxlint + Oxfmt, TypeScript 7                                                                                                                |
| Previews + e2e | One Worker Preview per branch, each with its own DO storage. `@playwright/test` against it.                                                                                                                                  |

## Invariants

Cross-cutting rules, each with its own enforcer. The alignment rules A1–A7 are
in [their own section](#clientserver-alignment).

- **I1.** Pages render from the URL, signed cookies and bundled puzzles. Only
  the store-backed pages read the store: the high score, solutions and profile
  pages (through the edge cache where shared). — _lint_ (step 2: only those page
  files may import `db/`)
- **I2.** Every flow works without JS, except the editor and hints. — _e2e_
  (`desktop-nojs`)
- **I3.** Every write is replay-safe: a client-made id plus a unique index. —
  _unit test_ (store scenario, step 3)
- **I4.** Cookies are set by the server. The outbox in IndexedDB is the one
  exception. — _lint_ (no `localStorage`/`sessionStorage`), _review_
- **I5.** The HTML is always the server's. The service worker caches pages; it
  never renders them. — _review_, _e2e_ (offline, step 5)
- **I6.** Unreleased puzzles never ship publicly: not as static files, not in
  the offline set, not in the service worker precache. — _build check_ (step 2:
  bundle and SW manifest), _unit test_ (offline set)
- **I7.** No code is imported from the Deno app. The puzzle corpus is the one
  thing read from `deno/`, at build time, until cleanup. — _lint_ (step 1: no
  imports from outside `web/`)
- **I8.** Redirects are 303. — _e2e_ (A1)

## Runtime and host

- **R1.** One Worker on Cloudflare Workers (workerd) serves pages, form POSTs,
  API endpoints, middleware and the cron. The DO is a class in the same
  codebase, exported from `src/worker.ts` next to the Astro adapter's
  `handle()`. There is no Node server and no separate serverless function. —
  _review_
- **R2.** The server is I/O-only. It runs no search: a solve or submit is
  verified by replaying the moves, and stars come from the puzzle's static
  minimum moves. — _review_
- **R3.** Environment comes from one env module in `src/server/`, with an
  explicit app-environment flag in place of today's `isDev` ("not on Deploy").
  `game/` never reads env. — _lint_ (`game/`: no `process.env`, `Deno.env`),
  _review_
- **R4.** Secrets are Worker secrets. — _review_

Facts:

- Workers limits: 128 MB memory per isolate, 30 s CPU by default (max 5 min),
  10k subrequests. Cron triggers on hourly or slower schedules get 15 min CPU.
- `COOKIE_SIGNING_KEY` is the same key the Deno app uses.
- Temporal: Bun has it natively; workerd gets a polyfill if it lacks it (pending
  the Astro spike).
- `node:zlib`, used for the progress cookie, runs under `nodejs_compat`. A
  runtime dependency to confirm in the Astro spike.

## Store

One SQLite-backed Durable Object is the whole database.

- **S1.** The Worker reaches the DO through `exports.Store` from
  `cloudflare:workers`, never a named binding: a named binding shares the main
  Worker's storage with every preview
  ([decision 52](decisions.md#52-reach-the-do-through-exports-previews-through-cf-previews)).
  — _review_; _lint_ when the DO code exists (step 3)
- **S2.** The solve is one `transactionSync`: insert the solution once (a unique
  index dedups), claim the path, award the score. No versionstamps, no retry
  loops, no best-effort follow-up writes. — _unit test_ (store scenario, step 3)
- **S3.** Migrations track the schema version in a `schema_version` table. DO
  SQLite refuses `PRAGMA user_version` (`SQLITE_AUTH`). `deleteAll()` drops the
  tables too, so migrations run again after a reset. — _unit test_ (store
  scenario, step 3)
- **S4.** Store code takes a minimal `exec(sql, ...params)` interface; on top of
  it sit typed SQL helpers or Drizzle's durable-sqlite driver (open). Tests are
  a handful of scenarios at the level of store operations on in-memory
  `bun:sqlite`, not of the SQL library or each query. — _review_
- **S5.** A solution is one row. The by-puzzle, by-user, by-user-and-puzzle and
  by-canonical-path lookups are indexes on that row, not copies. — _review_

Facts:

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

- **F1.** Pages are thin `.astro` shells. Components and islands stay TSX. —
  _review_
- **F2.** One island root per page with shared state. Astro islands don't share
  signals. A page whose islands share state (the puzzle page) gets one island
  root that owns the signals and renders the board and dialogs as ordinary
  children. — _build check_ (step 2)
- **F3.** Slot content stays server-rendered: children passed into an island
  root ship no client code. — _review_
- **F4.** Moves don't navigate. They update the URL with `history.replaceState`
  plus a signal. A `ClientRouter` swap per move would remount the board island.
  — _review_
- **F5.** `ClientRouter` handles client navigation and view transitions. It
  replaces Fresh Partials. Its fetches go through the service worker. Skub's
  router needs these changes for it — _e2e_ (back and forward navigation, step
  4):
  - Keep `history.state`; never write `{}`.
  - Listen for clicks on `document` in the capture phase, so `ClientRouter`
    leaves `data-router` links alone.
  - `useRouter` ignores other pathnames.
  - Unmount islands on `astro:before-swap`. Open bug: back navigation hits a
    stale island (`Invalid move`).
  - `ClientRouter` drops `data-js` on swap; the layout sets it again.
- **F6.** Static pages (cookie policy and similar) are prerendered at build. —
  _build check_ (step 2)
- **F7.** Puzzles are bundled at build time as a generated module. No runtime
  disk reads. Names (`danish-names.json`) load the same way. — _review_
- **F8.** "Play next" is a concrete link. The server renders the pseudo-random
  recommendation as `/puzzles/<slug>`, not a link to the `/puzzles/recommended`
  redirect. It picks from the player's offline set, so offline it lands on a
  cached page. — _e2e_ (step 4)
- **F9.** Astro Actions are not used. — _review_
- **F10.** Themes are colour-only variants of one look, plus high-contrast for
  accessibility: skub, dracula, acid, catppuccin, solarized-light, ember and
  high-contrast. There are no retro themes; a player whose saved theme was a
  retro one falls back to skub, the existing fallback. — _review_

Facts:

- **Astro 7.4+** with `@astrojs/preact` and `@astrojs/cloudflare` 15 (beta).
  Astro 6's adapter only supports Wrangler and Vite plugin v1. Workerd runs in
  dev, prerender and production. Warm SSR of a puzzle page takes 2–4 ms.
- **One Preact instance** needs `resolve.dedupe` plus `optimizeDeps.include`.
  The JSX setting must apply to the server environment too.

## Write model

- **W1.** One endpoint per write, whatever the source: a no-JS form POST, an
  island's `fetch` of the same `FormData` (through `submitForm()`) or an outbox
  replay. Each answers with a 303 and carries a client-made id, so a duplicate
  is a no-op (I3). — _e2e_ (every write route, step 4, both projects)
- **W2.** The client predicts, the server confirms. `game/` runs on both sides,
  so the island shows the result at once. The 303 lands on the same URL, and its
  `Set-Cookie` updates progress. — _e2e_ (A5)
- **W3.** Online-only is short: login, and any write whose action isn't flagged
  `offline`. Hints and the editor solve run in the browser. — _review_

## Client/server alignment

The client and server never diverge on what a request means or where it lands.
Reviewers check all seven.

- **A1.** Every write answers with a 303 to the page that shows its result. No
  JSON write endpoints. An island submits the same `FormData` with `fetch`
  through one shared `submitForm()` helper and follows the redirect in place.
  Offline, the service worker answers 202 Queued instead and `submitForm()`
  stays in place (see [offline](#writes)). — _e2e_ (every write route, step 4,
  `desktop-nojs`)
- **A2.** The URL is the only navigational state: moves, cursor, hint, Flash
  variant (`?flash=1`) and independent sub-states (`?hint=1`). A signal may
  mirror the URL. Nothing the server reads may exist only in a signal, or in an
  httpOnly cookie the client has to shadow (e.g. the hint count is
  server-rendered into props, not mirrored in a signal). — _e2e_ (the
  `desktop-nojs` project reaches every state by URL), _review_
- **A3.** Requests are self-contained. A write carries everything the server
  needs: for a solve, puzzle, moves, name, the Flash variant and a client-made
  id. The server verifies on its own terms, for example by replaying the moves.
  - It never reads a cookie to decide what a request means. — _review_
  - Cookies hold only identity, progress and the offline set. — _unit test_
    (typed cookie registry, step 3)
- **A4.** One pure function per derived view of the URL, in `game/`, shared by
  the server, the islands and the service worker: e.g.
  `derivePlayState(url, puzzle)` for moves, board and solved. Islands never
  re-derive these themselves. — _lint_ (`game/` imports only `game/`), _unit
  test_ (the function), _review_
- **A5.** JS changes presentation, not outcome. A JS path may show a pending
  state or animate, but it ends on the same URL and the same page as the no-JS
  path. A difference is a bug. — _e2e_ (the `mobile` and `desktop-nojs` matrix)
- **A6.** A page's sub-state is a pure function of the URL and player state,
  e.g. `getPuzzleState(url, player)` in `game/`: a state machine, not a dialog
  router. A param holds only what can't be derived. Independent sub-states
  (asked for or reported by a write) are params named after the state
  (`?hint=1`, `?feedback=sent`). Sub-states coupled to game state (the name
  form, first stars, the celebration) are derived from the board and the player,
  never params. The function returns one sub-state at a time. The server
  evaluates it on every render, so a reloaded solved board shows the right
  state. Offline, the island evaluates it from the cached page's props plus the
  solve it just made. Whether a sub-state renders as a dialog is the component's
  choice ([decision 59](decisions.md#59-pages-have-sub-states-not-dialogs)). —
  _unit test_ (the state function, one test per sub-state and order), _review_
- **A7.** Redirect targets depend only on the request and static data, e.g. an
  action's `redirect(input)` → the solved-board URL, in `game/actions/`.
  Anything that depends on player or store state is derived at render time,
  never baked into the redirect. The service worker doesn't compute redirects;
  this stays as good practice for the server. — _review_

Consequences:

- **Celebration stars** come from the progress cookie on the next render, not
  from redirect params.
- **Moves don't navigate** (F4).

## Offline

Offline, the player stays where they are. Pages are always the server's HTML;
the service worker caches them and queues writes, and never renders, redirects
or sets cookies (I5).

### Service worker

- **O1.** Hand-written, ~215 lines, 2.6 KB gz; not Workbox, not
  `@vite-pwa/astro`. The build manifest is a build-time Vite plugin that emits
  the hashed assets and a build version, inlined into `sw.ts`: assets only, no
  puzzles. — _review_, _build check_ (manifest holds no puzzles, step 5)
- **O2.** The offline set is a pure function in `game/` that picks the slugs to
  cache for a visit (the first page load of the day) from the released puzzles
  and the progress cookie: 10 random released puzzles the player hasn't solved,
  plus the daily puzzle. No handpicked list: the tutorial covers a new player's
  start and is cached with the first set. The set lives in a small signed cookie
  and the page lists the slugs. It only ever holds released puzzles (I6). —
  _unit test_
- **O3.** Precache `/` and every hashed asset of the build on install. Then the
  pages in the offline set (~10 × ~6 KB gz ≈ 60 KB per visit) in the background,
  the ones it doesn't have yet. Only when idle and on good connections, never on
  Save-Data. The page calls `navigator.storage.persist()` once filled; it's
  Window-only. They accumulate across visits, capped at 50 puzzle pages: over
  the cap, solved puzzles are dropped first, then the oldest. — _e2e_ (offline,
  step 5)
- **O4.** Assets are cache first, matched with
  `cache.match(request, { ignoreVary: true })`. Workerd sends `Vary: Origin` on
  `/_astro/*` and module scripts are CORS requests, so without it islands on
  cached pages never hydrate offline. — _e2e_ (offline, step 5)
- **O5.** Old assets are kept by build. Every page carries an `x-build` header;
  the per-build asset lists live in IndexedDB and are pruned on activate. Pages
  refresh lazily after a deploy: on visit, when the offline set lists them. —
  _e2e_ (an old tab survives a deploy, step 5)
- **O6.** Updates: an hourly `registration.update()`, and a full reload when
  `x-build` changes during a `ClientRouter` swap. Navigate-mode POSTs (forms
  sent before hydration) go straight to the network. — _e2e_ (step 5)
- **O7.** The service worker bundles `game/`. `game/` never imports server-only
  code (DB, env, cookie signing). — _lint_ (CD1)

### Navigation

- **O8.** Network first. On failure, or after ~400 ms, serve the cached copy if
  there is one. — _e2e_ (offline, step 5)
- **O9.** No cached copy, `ClientRouter` navigation: if the request fails or is
  still pending after ~3 s, a global offline overlay dialog opens over the
  current page: "Waiting for connection…" plus a "Play offline" call to action.
  If the request completes, the navigation continues and the overlay closes, so
  the player may choose to wait. — _e2e_ (offline, step 5)
- **O10.** No cached copy, full page load (typed URL, reload, new tab): the
  service worker serves offline Home directly. — _e2e_ (offline, step 5)

### Offline Home

There is no dedicated offline page. Offline Home is `/?offline&return=<url>`;
the service worker serves cached Home for it, matched ignoring the query.

- **O11.** With the flag, Home dims links whose target isn't cached (checked via
  `caches.keys()`; most of the archive) and shows a quiet "N solves will sync
  when you're back". When online again, it opens a dialog offering to return to
  `return`; "back home" drops the flag. `return` lives in the URL, so opened
  online `/?offline` renders normal Home and still offers the dialog. — _e2e_
  (offline, step 5)

### Writes

- **O12.** One action descriptor per write in `game/actions/`, with `path`,
  `parse(form)`, `redirect(input)` (used by the server only) and an `offline`
  flag. Server routes use `parse` and `redirect`. The service worker derives its
  allowlist from `actions.filter((a) => a.offline)` and runs the cheap shared
  validity check (e.g. `isValidSolution`) before queueing. — _unit test_
  (step 4)
- **O13.** Offline-capable writes always go through `submitForm()`, not plain
  `ClientRouter` form submits. — _review_
- **O14.** A write gets a ~5 s timeout before it's treated as offline, because
  tunnels hang rather than fail. Then the service worker queues the request
  (method, URL, body, id) in IndexedDB via `idb-keyval` and answers 202 Queued.
  `submitForm()` stays on the page and switches to the outcome state in place. —
  _e2e_ (offline, step 5)
- **O15.** Replays are idempotent (client-made id plus unique index), so a lost
  response just replays harmlessly. They run in order, triggered by the page
  relaying the `online` event, `visibilitychange` (for iOS), any successful
  request draining the queue first, and Background Sync (Chromium-only bonus).
  They use `redirect: "manual"`, so the write's 303 comes back as
  `opaqueredirect`, which counts as success. A 2xx or the 303 clears the entry,
  4xx drops it, a network error or 5xx keeps it. — _e2e_ (offline, step 5)
- **O16.** Cookies change only from the server's response on replay. The service
  worker has no signing key, and browsers ignore `Set-Cookie` on synthetic
  responses. — _review_
- **O17.** After a sync, the service worker messages open pages, so "saved on
  this device" quietly becomes "saved". — _e2e_ (offline, step 5)
- **O18.** No cross-page pending overlay for now. Other cached pages show stale
  progress until the next online render. — _review_

Path claims go by server receipt. A late solve quietly misses the claim.

### Offline solution dialog

- **O19.** The offline solution dialog shows stars as placeholders (dashed
  outlines or question marks; the final look is decided in the build, none are
  computed offline) and "Saved on this device". Calls to action: "Next puzzle"
  (cached) and "More puzzles" (→ offline Home), no "See solutions". A player
  without a name gets the name form; the name is queued with the solve, replayed
  in order, and the dialog shows their local (pending) name. — _e2e_ (offline,
  step 5)

### Hints offline

- **O20.** Hints work offline: the solver runs in the page's Web Worker, and the
  hint spend is an offline-capable write, queued like the others. Offline and on
  low-end devices a lower state budget applies (see [solver](#solver)). — _e2e_
  (`@js-only`, step 5)

## Caching and prefetch

- **C1.** Puzzle and archive pages aren't edge-cached. Warm SSR is 2–4 ms, so
  HTMLRewriter isn't needed. They render from bundled data and cookies, with no
  store call (I1). — _lint_ (I1)
- **C2.** Edge cache for shared DO query results, not HTML. The Worker's Cache
  API holds the top high score entries with names, and each puzzle's path
  groups, for 30–60 s with stale-while-revalidate. — _review_
- **C3.** Personalised pages render per player. `/highscore` and the solutions
  pages add the viewer's own row (from cookies) or solutions (a direct DO read,
  never cached). — _review_
- **C4.** A solve invalidates its puzzle's path groups in its colo. The Worker
  deletes that puzzle's cached entry (Cache API `delete`). The player's next
  request usually hits the same colo, so they see their path at once. Other
  players may lag by up to the TTL. — _review_
- **C5.** Early Hints for CSS and fonts. — _review_
- **C6.** Prefetch of the likely next page: the next released puzzle, the
  archive, and the solutions page after a solve. Astro prefetch (hover,
  viewport) or Speculation Rules (open). — _review_
- Speed Brain doesn't prefetch Worker routes, so it isn't relied on.

## Solver

- **SV1.** The solver runs only in the browser, in a Web Worker started by the
  page. No BFS on the server. Never in the service worker: a service worker
  can't start workers, and a long solve there would block every fetch. —
  _review_
- **SV2.** Lazy-loaded when a hint is requested or the editor opens. Precached
  by the service worker for offline use. It doesn't count against the 40 KB page
  budget. — _build check_ (PV5)
- **SV3.** The hint dialog always computes the hint in the Web Worker, online
  and offline, from the player's current position. The hint POST only records
  the spend: the server sets the hint-count cookie, and it's an offline-capable
  write (offline: 202, stay in place). — _e2e_ (`@js-only`)
- **SV4.** The hint allowance is one per puzzle, checked from the
  server-rendered hint count in props. It's trust-based, because the solver is
  public code anyway. On replay, a spend over the allowance is rejected and
  dropped quietly. — _e2e_ (`@js-only`)
- **SV5.** Offline and on low-end devices, a lower state budget applies.
  Positions over it say "No hint available from here". — _unit test_ (budget
  selection)
- **SV6.** Without JS there are no hints: the hint control is hidden under
  `noscript:` or shows a quiet "Hints need JavaScript". — _e2e_ (`desktop-nojs`)
- **SV7.** The editor solves in the same Web Worker, by messages. There is no
  `POST /api/solve` and no streamed solve. — _review_
- **SV8.** The solver stays TypeScript. `game/solver.ts` already packs states
  into typed arrays with a number-based visited set. Phones are limited by
  speed, not memory, and WASM's likely 1.5–2× wouldn't change which positions
  get a hint. No Rust ([solver spike](spikes/solver-budget.md)). — _review_

Budgets:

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

- **TC1.** Bun for installs, scripts and `bun test`; Vite 8, Oxlint + Oxfmt,
  TypeScript 7 (`tsc`). Vitest is the fallback runner. — _ci_ (`fmt:check`,
  `lint`, `typecheck`, `test`)
- **TC2.** `web/` has its own `package.json`, `bun.lock` and `tsconfig.json`.
  Nothing is shared with the Deno app's `deno.json`. — _review_
- **TC3.** Playwright and Oxlint always run as `bunx --bun`. — _review_
- **TC4.** Astro runs on Node ≥ 22.18 (dev, build, preview):
  `@cloudflare/config` refuses to load `cloudflare.config.ts` under Bun. Bun
  handles installs, `bun test`, scripts and Playwright. — _ci_
- **TC5.** `.astro/` stays gitignored. Astro runs `astro dev` detached when it
  detects an agent, and `.astro/dev.log` dumps the whole environment, tokens
  included. Agents don't share that log. — _review_

## Code

Details are in [`web/CLAUDE.md`](../../web/CLAUDE.md); the rules run as the
pinned Oxlint plugin `web/plugins/skub.ts`. Each `src/` folder imports only the
layers listed; `import type` is always fine.

| Folder                                             | May import                             |
| -------------------------------------------------- | -------------------------------------- |
| `game/`                                            | game                                   |
| `lib/` (client-safe)                               | lib, game                              |
| `server/` (env, cookies, auth)                     | server, lib, game, db                  |
| `db/`                                              | db, server, lib, game                  |
| `client/` (signals)                                | client, game                           |
| `components/`                                      | components, lib, game                  |
| `islands/`                                         | islands, components, client, lib, game |
| `pages/`, `layouts/`, `worker.ts`, `middleware.ts` | anything except `pages/`               |

- **CD1.** Imports follow the layers table, so server-only code (env, cookie
  signing, auth) stays in `server/` and `game/` bundles into the service worker.
  — _lint_ (`no-restricted-imports`)
- **CD2.** Imports across folders use the `#/` alias, in two sorted groups:
  third-party, then project. — _lint_ (`skub/use-hash-alias`,
  `skub/import-order`)
- **CD3.** No import cycles. — _lint_ (`import/no-cycle`)
- **CD4.** Complexity stays within Oxlint's defaults. A file over a limit is
  grandfathered by name; the limit is never raised. — _lint_ (`complexity`,
  `max-depth`, `max-lines-per-function`, `max-params`)
- **CD5.** `src/` file names are kebab-case. — _lint_ (`skub/kebab-filenames`)
- **CD6.** `components/`, `layouts/` and `islands/` files have one runtime
  export, named after the file. — _lint_ (`skub/single-export`,
  `skub/export-matches-filename`)
- **CD7.** No `localStorage` or `sessionStorage` (I4), and `game/` never reads
  env (R3). — _lint_ (`no-restricted-globals`, `no-restricted-properties`)
- **CD8.** Every `oxlint-disable` in `src/` carries a reason. — _lint_
  (`skub/disable-needs-reason`)

## Tests

### Unit tests

- **UT1.** One scenario per test: arrange, act, one assert, last. — _lint_
  (`skub/test-single-assert`)
- **UT2.** A `*_test.ts` holds only imports and top-level `test(...)` calls:
  zero fixtures, zero helpers, boards as literals. It imports only `bun:test`,
  `@std/assert` and the module under test. — _lint_ (`skub/test-top-level`,
  `skub/test-no-helpers`, `skub/test-unit-imports`)
- **UT3.** No type assertions in tests. Source functions take narrow generic
  contracts (`<T extends Pick<Board, "walls">>`), so a test arranges only what
  it exercises. — _lint_ (`typescript/consistent-type-assertions`)
- **UT4.** No mocks, no component tests. — _lint_ (`skub/no-mocks`,
  `skub/no-component-tests`)
- **UT5.** Every `src/game/` module with runtime exports has a sibling
  `_test.ts`. — _lint_ (`skub/game-has-test`)
- **UT6.** `src/game/**` has 100% line and function coverage per file. —
  _coverage gate_
- **UT7.** No negative assertions ("X never happens"): they pass for the wrong
  reasons. Such rules are held by review, not by tests. — _review_

### E2E tests

- **ET1.** Page tests (`src/pages/**/_e2e/`) stay on one page: one `goto`,
  expects only at the end. Journeys (`e2e/*-journey_test.ts`) span pages and
  don't repeat page tests. — _lint_ (`skub/e2e-page-structure`), _review_
- **ET2.** Locators are role and label only, so accessibility is tested through
  e2e ([decision 57](decisions.md#57-e2e-matrix-and-accessibility-through-e2e)).
  — _lint_ (`skub/e2e-role-locators`)
- **ET3.** Two projects, `mobile` (JS on, WebKit) and `desktop-nojs` (JS off).
  Every test runs in both unless tagged `@js-only`, `@desktop-only`,
  `@mobile-only` or `@nojs-only`. — _e2e_ (config), _review_ (tags)
- **ET4.** No mocks in e2e (`setOffline` is fine). — _lint_ (`skub/no-mocks`)
- **ET5.** A change runs the nearest page tests of each affected route plus
  every journey. — _ci_ (`select-e2e`; unclassified files fail)
- **ET6.** Tests share the database: assert deltas, never absolute aggregates.
  Page objects are thin query wrappers with no assertions. — _review_

## Platform CLI, previews and e2e

- **PV1.** `cf` with `cloudflare.config.ts` and `@cloudflare/vite-plugin` v2
  builds, runs dev in workerd and deploys. No Wrangler: the custom entrypoint,
  the SQLite DO, `nodejs_compat` and secrets all live in `cloudflare.config.ts`,
  and the adapter doesn't read `wrangler.*`. The adapter's auto-added `SESSION`
  and `IMAGES` bindings are turned off. — _review_
- **PV2.** One Worker Preview per branch
  (`cf previews deploy --preview-name <branch>`, at
  `<branch>-<worker>.skub.workers.dev`), each with its own DO storage because
  the DO is reached through `exports`, not a named binding
  ([decision 52](decisions.md#52-reach-the-do-through-exports-previews-through-cf-previews)).
  KV, D1 and R2 are shared unless bound separately. Cron triggers and routes
  target production only. — _ci_ (step 2)
- **PV3.** E2E reset is `deleteAll()` on the preview's DO, behind the e2e
  secret, and refuses outside a preview. — _e2e_ (step 2)
- **PV4.** E2E suites are duplicated per app
  ([decision 53](decisions.md#53-e2e-suites-are-duplicated-per-app)). `web/`'s
  copy runs on `@playwright/test` under Bun with the base URL as config, against
  the preview. `deno/` keeps its own suite. Ported tests are copied as they are;
  deliberate differences are listed in
  [parity.md](parity.md#deliberate-test-differences). — _review_
- **PV5.** Size budgets: JS ≤ 40 KB gz on the puzzle page (the lazy-loaded
  solver excluded) and ≤ 25 KB on home; CSS ≤ 16 KB gz for the entry and ≤ 6 KB
  per theme, with no unresolved `var(--…)`; the service worker adds ≤ 5 KB gz to
  the puzzle page and nothing to home before install. — _build check_ (step 2;
  the service worker, step 5)

Budgets GET TTFB ≤ 150 ms warm from EU and solve POST ≤ 400 ms are checked by
hand before the switch (step 7). Measured on workers.dev from Denmark: met
(GET + 1 DO read p95 67 ms; POST + 1 DO write p95 61 ms, budget 400 ms). Cold
first DO read 336 ms after deploy, 104 ms after 150 s idle. Single machine
([spike](spikes/astro-workerd.md#round-trips-deployed-from-denmark-edge-cph-do-in-ams)).

## Observability

- **OB1.** Tracing uses `@opentelemetry/api` in code, exported over OTLP
  (HTTP/JSON) to an external backend (open); PostHog takes logs, not traces.
  Product analytics is server-side `posthog-node`, flushed with `ctx.waitUntil`;
  the `/ph` proxy stays. — _review_
- **OB2.** Backup: an hourly Cron Trigger writes a backup to GCS or R2 (open). —
  _review_

## Repo layout

Until cleanup the repo is a temporary monorepo (see
[rollout.md](rollout.md#repo-shape)):

- **L1.** The new app is `web/`, beside the Deno app in `deno/`. Its source is
  under `web/src/`. Nothing imports across `deno/` and `web/` (I7). — _lint_
  (I7)
- **L2.** `web/` copied `game/` and the portable parts of `lib/` from the Deno
  app and owns them; components and islands are ported with their flow. The
  puzzle corpus and `candidates/` stay in `deno/` until cleanup, and the build
  bundles puzzles from `../deno/static/puzzles`. — _review_
- After cleanup `deno/` is gone and `web/` keeps its name.

## Authoring tool

The puzzle authoring tool is a set of dev-only pages in the new app.

- **AU1.** The pages and the integration are excluded from production builds. —
  _build check_ (step 4)
- **AU2.** Writes go through a dev-only Astro integration on the
  `astro:server:setup` hook, providing the save and promote endpoints. It runs
  in the Vite dev process on the host, not in workerd, and writes
  `candidates/*.md` and `static/puzzles/*.md` (in `deno/` until cleanup). The
  contract with the player app is the puzzle `.md` format and `game/`. —
  _review_

Scope: candidates, scoring, the metric catalog, calibration scripts, the
`/candidates` pages and the promote flow. Astro renders them, reusing the player
app's components. Retired when community submissions replace it. It is ported
before the switch, in rollout step 4. Until then it runs locally on the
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
