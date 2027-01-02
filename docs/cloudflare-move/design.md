# North star design

Skub as it will be, described as if it exists, and held to [rules.md](rules.md).
Mechanisms, libraries, versions, sizes, timeouts and cadences live here; the
rules state what must always hold. Reasons and rejected options are in
[decisions.md](decisions.md); the order of work in [rollout.md](rollout.md). A
PR may improve this design, as long as it keeps the rules.

## At a glance

| Concern        | What we use                                                                                                                                                                                                                |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime + host | Cloudflare Workers (workerd). One Worker serves everything.                                                                                                                                                                |
| Store          | PuzzleDO per puzzle (the record), PlayerDO per player, one HighscoreDO, one FeedbackDO, one RegistryDO and one AuthDO, outbox-projected ([60](decisions.md#60-store-entity-durable-objects-with-the-puzzle-as-the-record)) |
| Framework      | Astro 7.4+ + `@astrojs/preact` + `@astrojs/cloudflare` 15 (beta). Thin `.astro` page shells, TSX components and islands.                                                                                                   |
| Client state   | Preact islands + signals. One island root per page that has shared state. Independent page sub-states in query params (`?hint=1`). Full page loads, no client router.                                                      |
| Puzzles        | Bundled at build time as a generated module                                                                                                                                                                                |
| Static assets  | Workers Static Assets                                                                                                                                                                                                      |
| Offline        | Hand-written service worker: keeps Home, the offline page, one offline puzzle page and small puzzle files. The page queues offline writes in IndexedDB.                                                                    |
| Caching        | Shared store reads are not edge-cached. No page is prerendered. Early Hints. Prefetch.                                                                                                                                     |
| Solver         | TypeScript, in the browser only, in a Web Worker started by the page                                                                                                                                                       |
| Cron           | Cron Triggers: creates the next daily's PuzzleDO before release                                                                                                                                                            |
| Observability  | Cloudflare's built-in Workers tracing, no external backend. PostHog via `waitUntil` (pageviews too), `/ph` proxy.                                                                                                          |
| Platform CLI   | `cf` with `cloudflare.config.ts` and `@cloudflare/vite-plugin` v2. No Wrangler.                                                                                                                                            |
| Toolchain      | Bun (installs, scripts, `bun test`, Playwright), Node ≥ 22.18 for Astro, Vite 8, Oxlint + Oxfmt, TypeScript 7                                                                                                              |
| Previews + e2e | One Worker Preview per branch, each with its own DO storage. `@playwright/test` against it.                                                                                                                                |

## Invariants

Cross-cutting facts about how the app is shaped. The alignment items are in
[their own section](#clientserver-alignment).

- **Pages render without the store.** They render from the URL, signed cookies
  and the puzzles shipped with the build. Only the high score and solutions
  pages read the store, on every request, uncached (see
  [caching](#caching-and-prefetch)). The one other reader is the middleware,
  when it rebuilds the signed cookies: one is missing or fails verification, or
  a logged-in device last synced over 30 minutes ago
  ([decision 73](decisions.md#73-a-logged-in-device-resyncs-every-30-minutes)).
  Only those page files and the middleware import `db/` ([rule 4](rules.md)).
- **Every flow works without JS**, except the editor ([rule 2](rules.md)).
- **Replay safety** is a client-made id plus a unique index: a repeat write has
  no further effect.
- **Cookies are set by the server.** The offline write queue, in IndexedDB, is
  the one client-side persistence. `localStorage` and `sessionStorage` are
  banned through `no-restricted-globals`/`no-restricted-properties`. Cookies go
  through a typed registry.
- **The HTML is always the server's.** The service worker caches pages; it never
  renders them. The one exception is offline: the offline puzzle page is the
  server's, and the browser fills its board, title and back link from the
  puzzle's saved file
  ([decision 78](decisions.md#78-the-device-keeps-puzzles-not-their-pages)).
- **Unreleased puzzles never ship publicly:** not as static files, not in the
  offline set, not as puzzle files, not in the service worker's precache. The
  service worker never caches other players' data. The surfaces to check are the
  offline set, the puzzle file route (`/api/puzzles/<slug>`), the list of files
  to save (`/api/puzzles`), the service worker precache and the build manifest;
  the manifest is assets only. The Worker script holds every puzzle, unreleased
  ones too, so every route that serves a puzzle checks its release.
- **`hidden` is not a release gate.** It only leaves a puzzle out of listings.
  The tutorial, the onboarding puzzles and the endgame puzzle `loke` have it,
  and all play by direct link for anyone: the corpus is open source, so a gate
  on `loke` would keep nothing secret.
- **No code is imported from the Deno app.** The puzzle corpus is the one thing
  read from `deno/`, at build time, until cleanup (see
  [repo layout](#repo-layout)).

## Runtime and host

- One deployable serves pages, form POSTs, API endpoints, middleware and the
  cron. No separate server, no separate serverless function. The DOs are classes
  in the same codebase, exported from `src/worker.ts` next to the Astro
  adapter's `handle()`. There is no Node server.
- The server is I/O-only. It runs no search: a solve or submit is verified by
  replaying the moves, and stars come from the puzzle's static minimum moves.
  `server/` and `db/` don't import the solver.
- Environment is read in one place on the server, the env module in
  `src/server/`, which has an explicit app-environment flag in place of today's
  `isDev` ("not on Deploy"). `game/` never reads it: its lint bans
  `process.env`, `Deno.env`, `Bun.env`, `import.meta.env` and `env` from
  `cloudflare:workers` ([rule 6](rules.md)).
- Deploy config lives in Cloudflare
  ([decision 69](decisions.md#69-deploy-config-lives-in-cloudflare-workers-builds-builds-previews)).
  Plain vars are Workers Builds build variables (production and previews sets),
  read from `process.env` at build time by `cloudflare.config.ts` and deployed
  as text bindings. Secrets are Worker secrets in production and Previews Base
  config secrets on previews. `COOKIE_SIGNING_KEY` is the new app's own key;
  previews get a separate one
  ([decision 62](decisions.md#62-the-new-app-signs-cookies-with-its-own-key)).
  GitHub holds only the cleanup token and account ID, and `E2E_SECRET` for
  Playwright.
- Workers limits: 128 MB memory per isolate, 30 s CPU by default (max 5 min),
  10k subrequests. Cron triggers on hourly or slower schedules get 15 min CPU.
- Temporal: Bun has it natively; workerd has none, so `temporal-polyfill` loads
  first in `src/worker.ts`.
- `node:zlib`, used for the progress cookie, runs under `nodejs_compat`. A
  runtime dependency to confirm in the Astro spike.

## Store

Several SQLite-backed Durable Objects (DOs); the puzzle is the record. Reasons,
numbers and the alternatives are in
[decision 60](decisions.md#60-store-entity-durable-objects-with-the-puzzle-as-the-record)
and the [spike](spikes/entity-dos.md).

- **PuzzleDO** (one per puzzle slug, `locationHint: "weur"`): the record and the
  single commit point. Tables: solution, path group and first-finder claim, and
  feedback on the puzzle: one row for each message or rating (difficulty, liked)
  a player sends. The next daily's PuzzleDO is created by a daily cron at 21:00
  UTC, production only, so the first solver doesn't wait for it to be placed
  (the schema still migrates on the first write).
- **PlayerDO** (one per player): profile (name, theme, remembered level,
  tutorial done, editor draft, linked Auth0 `sub`), auth sessions, and a
  projection of the player's solves and best stars per puzzle, plus which
  puzzles they've rated (for the cookie rebuild). The session cookie is signed
  and carries `{sessionId, playerId}`, plus a `login` flag on logged-in
  sessions; the middleware reaches the PlayerDO by player id. Only a login has a
  record there. Its cookie also carries `checkedAt`, and the record is read
  again once that is 30 minutes old (the resync window,
  [decision 73](decisions.md#73-a-logged-in-device-resyncs-every-30-minutes)),
  so logout ends a copied cookie within that time. An anonymous session stands
  on its signature, with no read. A failed read keeps the login. New players get
  `newUniqueId()` (no global name check: ~76 ms vs ~208 ms first access);
  imported Deno players get `idFromName(legacyId)`, created by the import.
  Placement: a `locationHint` from the request's continent where it matters.
  Measured: a hint made no latency difference from Denmark; untested from other
  continents (open).
- **HighscoreDO** (one): the all-time ranking, one list for every level, a
  projection of each player's best stars per puzzle and level. A puzzle counts
  once per player, at the level with the most points, the higher one on a tie.
  The weekly high score is computed the same way from that week's seven daily
  PuzzleDOs, one call each, on every request, not edge-cached
  ([decision 68](decisions.md#68-shared-store-reads-arent-edge-cached)). The
  spike measured the 7-object merge at p50 60 / p95 65 ms.
- **FeedbackDO** (one): feedback on the game rather than a puzzle, from the high
  score, profile and sidebar links. Low volume: an inbox, written once per
  message and emailed through its outbox.
- **RegistryDO** (one): the PlayerDO's outbox appends each new player once
  (append-only, off the request path). Nothing reads it yet; it is the one list
  of players.
- **Auth:** one AuthDO, a directory: indexed tables of Auth0 `sub` → player id
  (set once; a lost race gets the existing id; only the import overwrites it)
  and legacy session id → player id, written by the import
  ([65](decisions.md#65-sql-native-shapes-not-kv-workarounds)). `oauth_state`
  and the PKCE verifier live in a short-lived signed httpOnly cookie, cleared on
  the callback; no store object.
- **Legacy cookies:** the Deno app's identity is two raw, unsigned UUID cookies,
  host-only on `skub.app`: `user_id` (every player, anonymous included) and
  `auth_session` (logged-in players). The middleware honours both, in the Deno
  app's order:
  1. A valid session first: the signed new session cookie; else a legacy
     `auth_session`, vouched for by the signed `profile` cookie when
     `profile.sessionId` matches (the player id with no index lookup), else
     looked up in the legacy-session index the import writes. Either gives only
     the player id: the session must still exist in that PlayerDO, and a miss
     there counts as stale. A stale `auth_session` (not found) falls through and
     is cleared.
  2. Only without a valid session, `user_id` is the player id. It equals the
     legacy id, so `idFromName(legacyId)` reaches the imported PlayerDO. On a
     logged-in second device it is a stale anonymous id, so the session's player
     wins.
  3. Neither: a new player.

  On the next response the middleware issues the new signed session cookie; for
  an `auth_session` it keeps that session id and sets `login`. A GET with a
  vouched `auth_session`, `profile` and `progress` reads only the session
  record, unless a resync is due. An unknown `auth_session` costs one
  auth-object read on that request and writes nothing; the cookie is then
  cleared, so it is once per stale cookie. A legacy `user_id` without a valid
  `progress` or `profile` cookie (Deno-signed ones fail verification under the
  new key) triggers their rebuild (one PlayerDO read, as when the cookie is
  missing); for an id with no imported record it finds nothing, issues an empty
  progress cookie and mints no store object (a read writes nothing, and only a
  write creates an object's storage). Logout deletes the session in the PlayerDO
  and its index entry, and clears the session cookie, `user_id`, `auth_session`,
  `profile` and `progress`, so honouring legacy cookies can't bring a login
  back. Until the [rollback window](rollout.md#rollback) closes, the legacy
  cookies are written only for players who arrived with them, so a switch back
  to the Deno app recognises everyone it knew; players new to the new app never
  get them, since a rollback can't carry their data. A player who logs in on the
  new app during the window gets no `auth_session`, as the Deno app has no
  record of that session; after a rollback they stay anonymous on that device
  until they log in again. After the window it stops writing them. Reading them
  stays until cleanup.
- **Reaching them:** through `exports` from `cloudflare:workers`, never a named
  binding: a named binding shares the main Worker's storage with every preview
  ([decision 52](decisions.md#52-reach-the-do-through-exports-previews-through-cf-previews)).
  One store accessor reaches all of them; page and route code never names an
  object.
- **Solve:** one transaction in the PuzzleDO, in one synchronous turn: decide
  the path claim (fewer than `PIONEER_PATH_LIMIT` claims on that path at the
  level in the solve's region, one when unset, counted in the same transaction;
  [98](decisions.md#98-pathfinder-is-raced-once-per-region)), compute the
  solve's stars with the existing `game/` score functions, then one insert with
  the final values (unique on the client-made id, `ON CONFLICT DO NOTHING`,
  never `INSERT OR IGNORE`, which swallows NOT NULL violations), flagged for the
  outbox, and arm the alarm (no awaited `getAlarm` first). The claim is decided
  once and stored on the row, never recomputed: the `first` star is an event the
  player saw. A new path earns it within 1 move of the level's moves left. Stars
  are 0/1 columns plus a comparable `rank`; bits exist only in the cookie. The
  store exposes the solve only as that operation.
- **Projections** into the PlayerDO and HighscoreDO are idempotent on the
  solution id and monotonic (max, recomputed sums, upserts that only rise),
  never increments, so redelivery and reordering are harmless. A rating adds its
  puzzle to the player's rated set the same way. Names are copied onto rows
  (names are permanent).
- **Outbox:** a flag column on the record row plus the object's alarm. `alarm()`
  never throws: per row it records attempts and the last error. A row gets 3
  attempts (retried after 5 s and 30 s, for a blip); then it stops, stays
  pending, and is logged. It is never deleted, and a restore replays it. Longer
  outages and bugs are beyond what the drain handles on its own. While
  deliverable rows remain it re-arms, and the constructor re-arms if rows are
  due. Measured: projection lag p50 211 / p95 570 ms.
- **Reads after a write** go to the record: the viewer's own solutions come from
  the PuzzleDO, not the PlayerDO. Profile and the all-time high score may lag by
  the drain. The progress-cookie rebuild (middleware, when the cookie is missing
  or fails verification, or a resync is due) reads the PlayerDO projection; lag
  is acceptable there, as a resync merges it into the cookie. The cookie holds
  each puzzle's result, the stars and moves of the solve with the most stars at
  any level, and the best moves played at every level solved; a solve stored
  with no level counts at the puzzle's authored level. Progress-cookie writes
  merge with the incoming cookie: a solve with more stars replaces a puzzle's
  result, on equal stars the one with fewer moves; its stars are the best and
  the pioneer of any solve, and every solve keeps its level's best; rated
  puzzles are a union. No GET mints or reads a store object for a new visitor
  ([rule 4](rules.md)); "no record yet" lives in the cookie.
- **Cross-object changes** (a first name onto earlier solves, login merge) are
  outbox fan-outs from the PlayerDO to PuzzleDO rows and the HighscoreDO, not
  only the PlayerDO. Login merge is this design's clearest extra cost against
  one DO, where it is a single UPDATE.
- **Interface:** store code depends on a minimal SQL-execution interface,
  `exec(sql, ...params)`, with typed SQL helpers on top
  ([decision 63](decisions.md#63-sql-access-typed-helpers)). Tests run on
  in-memory `bun:sqlite`: a handful of scenarios at the level of store
  operations, not of the SQL library or each query.
- **Migrations:** each object kind keeps its schema version in a
  `schema_version` table. DO SQLite refuses `PRAGMA user_version`
  (`SQLITE_AUTH`). `deleteAll()` drops the tables too, so migrations run again
  on the next write.
- **Recovery:** Cloudflare's point-in-time recovery, 30 days back per object,
  and no backup of our own
  ([decision 84](decisions.md#84-the-new-app-has-no-backup-of-its-own)). After
  it, re-projection: reset the outbox flag on the restored object's rows and let
  the alarm drain. Projections are idempotent, so double delivery is harmless;
  feedback rows older than a day would be emailed again. The KV → SQL import is
  a replay through the outbox: batched per PuzzleDO, profiles per player,
  chunked.
- **Limits:** ~1,000 req/s and 10 GB per object. The hot object is the daily's
  PuzzleDO. If the drain lags, the alarm hands batches to a Queue.
- **Solve cost:** a returning player's solve measured p50 72 / p95 97 ms against
  43 for one DO, from arming the alarm on the write path. Invisible with JS; the
  no-JS player waits for it.
- **Puzzle feedback** messages are emailed through the PuzzleDO's outbox, like
  the FeedbackDO's. Offline tools read ratings across PuzzleDOs by bundled slug.
- **Plan:** Workers Paid (~$5/month), true of any design. The Free plan's 100k
  rows written per day would not take an import.

## Framework and rendering

- **Astro 7.4+** with `@astrojs/preact` and `@astrojs/cloudflare` 15 (beta).
  Astro 6's adapter only supports Wrangler and Vite plugin v1. Workerd runs in
  dev, prerender and production. Warm SSR of a puzzle page takes 2–4 ms.
- **Pages** are thin `.astro` shells; logic lives in components, islands and
  `game/`, which stay TSX. Server-rendered content passed into an island ships
  no client code.
- **Island root:** Astro islands don't share signals, so a page whose
  interactive parts share state has one island root that owns the signals and
  renders the board and dialogs as ordinary children. The build check counts
  `client:` directives per page in `.astro` sources, transitively over their
  `.astro` imports.
- **Moves:** `history.replaceState` plus a signal, so moves don't navigate.
- **Prerendering and bundling:** no page is prerendered
  ([decision 83](decisions.md#83-no-page-is-prerendered)): the layout reads the
  player's cookies, and the middleware does what offline needs. Puzzles are a
  generated module; `danish-names.json` loads the same way. No runtime disk
  reads: no file-system imports in `src/`.
- **Play next:** the server renders the pseudo-random recommendation as
  `/puzzles/<slug>`, not a link to the `/puzzles/recommended` redirect. Its
  random step picks from the player's offline set, so offline it lands on a
  puzzle the device has, and from any puzzle once the set is solved. It doesn't
  link the puzzle being left, unless only `loke` remains.
- **Themes:** colour-only variants of one look: skub, dracula, acid, catppuccin,
  solarized-light and ember, plus high-contrast for accessibility. Theme ids are
  a closed type; an unknown saved theme falls back to skub. There are no retro
  themes today, so a player whose saved theme was a retro one falls back to
  skub, the existing fallback.
- **Astro Actions are not used.** Writes are plain endpoints (see
  [write model](#write-model)).
- **One Preact instance** needs `resolve.dedupe` plus `optimizeDeps.include`.
  The JSX setting must apply to the server environment too.
- **Navigation is full page loads**, with no client router
  ([decision 75](decisions.md#75-pages-load-whole-with-no-client-router)).
  Skub's own `?dialog=` router is gone
  ([decision 59](decisions.md#59-pages-have-sub-states-not-dialogs)); sub-state
  params are read by the page's state function (alignment 6) and the island.
- **View transitions** are CSS cross-document only, and only a puzzle's board
  moves: a card's board and its page's board share a name, and the rest of the
  page swaps at once. A page opts in itself, never the global stylesheet; a
  puzzle page only on its untouched board, bare or under the level picker a card
  leads to, so no move animates. The board only grows in: its page drops the
  name once it has landed, so leaving is instant. A dialog shows after the board
  has landed. Nothing transitions under reduced motion
  ([decision 106](decisions.md#106-a-puzzles-board-grows-into-its-page)).

## Write model

One endpoint per write, whatever the source: a no-JS form POST, a JS submit of
the same form data, or a replay of a queued write. Each answers with a 303 and
carries a client-made id, so a duplicate is a no-op. Write routes are built from
the action descriptors (see [writes](#writes)). The island submits through
`submitForm()` (the same `FormData` as the no-JS form POST). The replay is the
outbox's.

The client predicts, the server confirms. `game/` runs on both sides, so the
page shows the result at once. The 303 lands on the same URL, and its
`Set-Cookie` updates progress.

The server confirms from the record. A solve waits only for the PuzzleDO
transaction; the 303 sets the score cookie from its result. Everything else (the
player's projection, the all-time high score) follows through the outbox, never
inside the request. Cross-object writes are fan-outs from the outbox, not
awaited calls ([store](#store)).

Only solves (with their name) and hints work offline; login and every other
write need a connection
([decision 77](decisions.md#77-offline-keeps-solves-and-hints)).

## Client/server alignment

The client and server never diverge on what a request means or where it lands
([rule 4](rules.md)). Seven items:

1. **Every write answers with a 303** to the page that shows its result, and
   every redirect is a 303. No JSON write endpoints. A JS submit sends the same
   form data through one shared helper, `submitForm()`, and follows the redirect
   in place. Offline, `submitForm()` queues the write and the page stays in
   place (see [offline](#writes)). The action descriptor builds the redirect.
2. **The URL is the only navigational state:** moves, cursor, the level
   (`?level=`) and independent sub-states. The hint is one: the `?hint=1`
   sub-state (item 6). Client state may mirror the URL: a signal may mirror it.
   Nothing the server reads may exist only in client state, or in an httpOnly
   cookie the client has to shadow: whether the hint is spent is server-rendered
   into props, not mirrored in a signal.
3. **Requests are self-contained.** A write carries everything the server needs:
   for a solve, puzzle, moves, name, level (`?level=`) and a client-made id. The
   server verifies on its own terms, for example by replaying the moves.
   - It never reads a cookie to decide what a request means; write handlers take
     only the parsed request.
   - Cookies hold only identity (the signed session, plus the legacy `user_id`
     and `auth_session` read during the transition), progress, profile, the
     offline set, consent (`tracking_id`), the short-lived per-puzzle hint flag,
     the closed launch banner and the stats Home last showed, through a typed
     cookie registry. No Flash cookie remains, and an old `?variant=flash` is
     ignored.
4. **One pure function per derived view of the URL**, in `game/`, shared by the
   server, the islands and the service worker: `derivePlayState(url, puzzle)`
   for moves, board and solved. Islands never re-derive these themselves.
   `game/` imports only `game/`.
5. **JS changes presentation, not outcome.** A JS path may show a pending state
   or animate, but it ends on the same URL and the same page as the no-JS path.
   A difference is a bug. The `mobile` and `desktop-nojs` e2e matrix covers it
   ([rule 2](rules.md)). Home's Shuffle swaps server-rendered HTML in place, so
   anything on a page that depends on the address has to be swapped with it.
6. **A page's sub-state is a pure function of the URL and player state:**
   `getPuzzleState(url, player)` in `game/`, a state machine, not a dialog
   router ([rule 5](rules.md)). A param holds only what can't be derived.
   Independent sub-states (asked for or reported by a write) are params named
   after the state (`?hint=1`, `?feedback=sent`). Sub-states coupled to game
   state (the name form, first stars, the celebration) are derived from the
   board and the player, never params. The level picker is asked for by
   `?dialog=level`, the button beside the puzzle's name with the board's level
   and moves; it wins over a solved board, and Close returns to the same board.
   A bare URL 303s to the remembered level; while none is remembered it shows
   the picker by itself, onboarding puzzles aside. The function returns one
   sub-state at a time and the server evaluates it on every render, so a
   reloaded solved board shows the right state. Offline, the page evaluates it
   from the progress it carries plus the solve it just made. Whether a sub-state
   renders as a dialog is the component's choice
   ([decision 59](decisions.md#59-pages-have-sub-states-not-dialogs)).
7. **Redirect targets depend only on the request and static data:** an action's
   `redirect(input)` in `game/actions/` → the solved-board URL, taking only the
   parsed input. Anything that depends on player or store state is derived at
   render time, never baked into the redirect. The service worker doesn't
   compute redirects; this stays good practice for the server.

- **"Solved!" shows this solve's stars,** worked out from the URL's level and
  moves, never the puzzle's best from the progress cookie. Only pioneer comes
  from the redirect (`?pioneer=1`), as the store alone knows it
  ([decision 91](decisions.md#91-solved-shows-the-solve-just-made)).
- **Moves don't navigate** (see [framework](#framework-and-rendering)).

## Offline

Offline, the player stays where they are. Pages are the server's HTML, the
offline puzzle page's board and the offline dialog's text aside; the service
worker caches, and never queues or replays writes, renders or sets cookies.
Spike: [offline-sw](spikes/offline-sw.md).

### Service worker

- **Worker:** hand-written in `sw.ts`, budget 5 KB gz, checked in CI with the
  inlined asset list; not Workbox, not `@vite-pwa/astro`. The build manifest is
  an Astro integration that, after the client build, builds `sw.ts` to `/sw.js`
  with the hashed assets and a build version inlined: assets only, no puzzles.
  The version is new on every build, so every deploy installs a new worker. It
  may bundle `lib/` and `game/`; the layers (see [code](#code)) keep server-only
  code out of it. Registered by the layout, in builds only, after load.
  Navigation preload sends a page's request while the worker starts.
- **Stored pages:** Home (as `/?offline`), the offline page (`/offline`) and the
  offline puzzle page (`/puzzles/offline`), all the player's and the build's.
  Fetched on install, and again after the next page that loads when the worker
  has seen a write (any non-GET, or `/auth/`) or a copy is from another UTC day
  than that page (their `Date` headers). The write is noted in Cache Storage, so
  it survives the worker being stopped. It runs after the page is answered; one
  given up on doesn't count, so on a connection that is always slow they wait
  for a page that has no limit. A copy from another build than the worker's
  isn't stored, as its files aren't on the device; that build's own worker
  stores it.
- **Puzzle files:** `/api/puzzles/<slug>` is what a board is made from: the same
  for every player and build, released puzzles only. The device keeps them in
  one cache that every build shares, and fetched once per cache name. Changing
  the file's shape or a shipped puzzle's file means bumping the name's version:
  the new worker drops the old cache and the puzzles are saved again.
- **Offline puzzle page:** one document for any puzzle URL. In the browser it
  takes the puzzle from the address, reads its file and shows the board the
  address describes, with the player's name, results and remembered level as the
  page carries them: a bare address opens at that level. It shows no level
  choice and no rating.
- **Offline set:** a pure function in `game/` picks the puzzle slugs a visit
  saves, from the released puzzles and the progress cookie; it only ever holds
  released puzzles, in dev too. Chosen by the middleware on the first page load
  of the day (the daily's day, UTC): up to 10 released puzzles the player hasn't
  solved, plus the daily puzzle. The unsolved onboarding puzzles (Lars and Lone)
  take the first places right after the tutorial; once any other puzzle is
  solved they are never offered again, online or offline. The tutorial isn't
  saved ([decision 77](decisions.md#77-offline-keeps-solves-and-hints)). The set
  lives in a small signed cookie and the page lists the unsolved ones
  (`skub-day`). Login and logout leave it: solved puzzles are skipped when
  picking.
- **Caching:** every page hands the list to the worker once idle, only on a good
  connection, never on Save-Data, and the worker fetches the files it lacks, one
  at a time. After that, and under the same conditions, the page itself saves
  the other released puzzles, one every 4 s while it is open, unsolved first,
  then newest, with no cap
  ([decision 78](decisions.md#78-the-device-keeps-puzzles-not-their-pages)). It
  fetches them without cookies, as an answer that sets the progress cookie could
  undo a solve made meanwhile. Which and in what order is in the player's list
  (`/api/puzzles`), which the worker stores with the files and fetches again
  with the stored pages, so a full device asks nothing.
- **Assets** and puzzle files are cache first, matched with
  `cache.match(request, { ignoreVary: true })`. Workerd sends `Vary: Origin` on
  `/_astro/*` and module scripts are CORS requests, so without it islands on
  cached pages never hydrate offline.
- **Builds:** a deploy doesn't break an open tab or a stored page. Every page
  carries an `x-build` header, the same version the worker is built with, and
  each build has its own cache of assets and stored pages. Assets are matched
  across all of them. The worker notes the build of each tab it answers, in
  Cache Storage. On activate it keeps its own cache, those of open tabs' builds
  and the puzzle files, and everything while a tab has no note (a first visit
  that never navigated).
- **Updates:** the browser checks for a new service worker on every navigation.
  A plain form POST goes straight to the network; if that fails the player gets
  the offline page, whose return is the page the form was on: the worker
  redirects to `/offline?return=<referrer>`, its one redirect.

### Navigation

Network first. When the request fails or is still pending after 3 s, Home gets
its stored copy, a puzzle URL whose file is on the device gets the offline
puzzle page, and any other page gets the offline page. The limit is the same for
a fresh board: the offline puzzle page has no level choice, so a slow connection
that works shouldn't lead to it. Forms and `/auth/` have no limit, as the server
may be halfway through them. Nor has the way back from the offline page or
Home's copy, or a sent solve's way to its stars, so a connection that is always
slow still gets there. With no stored page to show, the wait goes on. A request
given up on is cancelled: Chromium holds a second request for a URL until the
first answers, so a hung one would hold up the way back.

### Offline dialog

Trying something that needs a connection opens a dialog: "You're offline", how
many puzzles are on the device and how many are solved (onboarding puzzles
aren't counted), and with solves waiting, how many will be sent. "Play a puzzle"
goes to a puzzle on the device: an onboarding puzzle right after the tutorial,
else a random unsolved one, else a random solved one, never the one on the page.
It is left out when the device has none. "Close" is the quiet way out under it
([decision 80](decisions.md#80-offline-is-a-dialog-not-a-home-page)).

The layout renders it in an inert `<template>` that a script fills and opens, so
it adds no component to any page's JS.

- **Over a page:** while `navigator.onLine` is false and a service worker
  controls the page, a plain click on a same-origin link that can't open offline
  is stopped and opens the dialog; Close closes it. A saved puzzle's link, an
  anchor, and a link the page answers itself (moves) work as usual, as do other
  sites'. The feedback dialog and the level picker are rendered by the server,
  so their links can't open offline. The device is read when the connection
  goes, so the click is decided on the spot. Back online, the dialog closes and
  links work again.
- **Every page says so** meanwhile
  ([decision 81](decisions.md#81-every-page-shows-that-its-offline)): in the
  header, an "Offline" button that opens the dialog takes the trophy and profile
  icons' place. Links that would open it, and buttons that post a form, are
  greyed, also when they appear later, and still take a tap. A form that isn't
  answered in place opens the dialog instead of leaving the page.
  `data-offline-ok` marks what works without a connection: the board, undo and
  redo, the hint, the name form of a solve kept on the device. Two ways out of a
  dialog load a page online and are taken in place offline: "Not now" in
  feedback closes it, and the level picker's "Play" opens a saved puzzle at the
  level picked, without remembering it, so its checkbox is hidden. A puzzle
  page's back arrow goes to Home meanwhile: the archive isn't kept on the
  device. Back online it all returns, without a reload.
- **Home's copy** ([decision 82](decisions.md#82-home-opens-offline)): Home as
  the worker last stored it, stored under `/?offline` so the layout can mark it.
  It is in the offline state whatever `navigator.onLine` says, and shows no
  dialog until a tap. Links to Home open offline, so they aren't greyed. Once a
  request reaches the network it sends what waits (up to 5 s) and loads Home by
  itself, unless the player has tapped a way out; an open dialog holds it until
  closed.
- **The offline page** (`/offline`): nearly empty, with the dialog. The service
  worker stores it and serves it in place of a page it can't reach, at the
  requested URL with no redirect, as when the app is opened or reloaded offline
  or the browser wrongly thinks it is online; a form that couldn't be sent gets
  `/offline?return=<url>`. "Close" goes back in history, as only that can bring
  the page back without a connection. With no page to go back to it reads "Try
  again" and reloads.
- Once a request reaches the network (tried on load, on `online`, on
  `visibilitychange` and every 5 s, as a hang may end without an event), the
  offline page goes on to where the player was heading, unless they have tapped
  a way out. After a way there that failed, the next try waits for the next 5 s
  check.
- The cookie banner is hidden on Home's copy, the offline page and the offline
  puzzle page: its answer can't be sent.

### Writes

Each write is declared once as an action descriptor in `game/actions/`, with its
`path`, `parse(form)` and `redirect(input)` (used by the server only). Server
routes use `parse` and `redirect`. Offline-capable writes always go through the
one shared submit helper, `submitForm()`, not plain router form submits (a
lint).

- For a write that opts in (`queue`), `submitForm()` puts the write (URL, form
  fields, id) in IndexedDB via `idb-keyval`, sends it, and takes it out once it
  is answered, so it survives a closed tab. After ~5 s without an answer it
  counts as offline, because tunnels hang rather than fail: the write stays
  queued and the page shows the outcome in place. The service worker handles no
  writes, so an online write is sent as it would be without one.
- Replays are idempotent (client-made id plus unique index), in order, each
  taking effect exactly once even if a response was lost. The page sends them as
  it sends an online write, so cookies are stored the usual way in every
  browser. It sends on load, on the `online` event and on `visibilitychange`
  (for iOS). One tab sends at a time, one write at a time (a Web Lock), new
  writes included: each response rewrites the whole progress cookie. A timed-out
  request is cancelled and stops the replay, and a new write's ~5 s includes its
  wait for the lock. A 2xx after the redirect clears the entry, 4xx drops it, a
  network error, 5xx or 429 keeps it. An answer that keeps it doesn't hold up
  the writes behind it. Without a service worker nothing is queued, as no page
  would send it: the write goes out plainly.
- Every page can send, but loads the code only once a service worker controls
  it, outside its initial JS.
- The page calls `navigator.storage.persist()` when a solve is queued, not for a
  hint or puzzle files, which can be fetched again; it's Window-only, and
  Firefox asks the player.
- Queued solves stay with their player, or they would name a new one for good.
  With JS and a service worker, the profile page's "Log in" and "Log out" send
  them first, for up to ~5 s. A waiting hint isn't counted or mentioned: its
  flag belongs to the device. What can't be sent doesn't stop a login, and
  counts for the account. Offline, both open the offline dialog. Online, waiting
  solves do stop a logout: a dialog says how many solves are waiting, and "Log
  out anyway" deletes them once the logout has gone through, under the send
  lock.
- Cookies change only from the server's response. The service worker has no
  signing key: `server/` never reaches its bundle.
- After a sync open pages hear about it, so "Saved on this device" gives way to
  the celebration.
- No cross-page pending overlay for now. Stored pages show stale progress until
  they're next fetched.
- Path claims go by server receipt. A late solve quietly misses the claim.

### Offline solution dialog

The offline solution dialog shows the solve's stars, worked out on the device as
online, no pioneer until the solve is sent, and "Saved on this device". Call to
action: "Next puzzle", no "See solutions". "Next puzzle" is picked as the
offline dialog's puzzle is; without one it isn't shown. Every solve is posted, a
repeated one too, as online: the server decides what is new. A player without a
name gets the name form; the name is queued with the solve and replayed in
order. Until it is sent, the offline puzzle page uses the first waiting name as
the player's.

The open dialog follows its own solve: whichever tab sends the queue tells the
open pages what was answered. Once the server has taken it, the page loads its
address again by itself, however slow the connection, and shows the celebration.
Not when the player has tapped a way on meanwhile. A refused solve stays as it
was.

## Caching and prefetch

- Nothing is edge-cached: no HTML and no store results
  ([decision 68](decisions.md#68-shared-store-reads-arent-edge-cached)). Puzzle
  and archive pages aren't edge-cached. Warm SSR is 2–4 ms, so HTMLRewriter
  isn't needed. They render from bundled data and cookies, with no store call.
- `/highscore` and the solutions pages read the store on every request: the top
  high score entries with names (the weekly one computed from seven PuzzleDOs),
  and each puzzle's path groups. A solve is visible on the next read.
- They add the viewer's own row (from cookies) or solutions (a direct PuzzleDO
  read).
- Early Hints for CSS and fonts: middleware sets a `Link: rel=preload` header on
  200 HTML pages, naming the build's own stylesheet and the font (`?url`
  imports, never typed). Not the theme stylesheet: the edge caches the hint per
  URL, so only what is the same for every player is hinted. The edge replays it
  as a 103 from the second request on; needs Early Hints on in the zone, so it
  can't be seen on `workers.dev`.
- **The next page loads ahead**
  ([decision 79](decisions.md#79-the-service-worker-loads-the-next-page-ahead)):
  when a link is hovered or touched, the page tells the service worker, which
  starts on it and answers the navigation with it, unless the navigation's own
  request is first. It skips the HTTP cache, so neither waits for the other, and
  the one not used is cancelled. One page at a time, good for 5 s and used once.
  Any write or `/auth/` request cancels it. Never on Save-Data. Only pages on a
  short list load ahead, as some GETs change something (`/auth/login` starts a
  login): a new page joins only if opening it changes nothing. The request made
  ahead says so in a header, `x-ahead`: Home then leaves the stats it showed to
  the navigation's own request.
- Speed Brain doesn't prefetch Worker routes, so it isn't relied on.

## Solver

- **Runtime:** with JS the solver runs in the browser, off the main thread: a
  Web Worker started by the page. The editor solves in the same one, by
  messages. There is no `POST /api/solve` and no streamed solve; the one search
  on the server is the no-JS hint POST (see Hint). It never runs in the service
  worker, which can't start workers, and a long solve there would block every
  fetch. Only the solver's worker entry imports it.
- **Loading:** lazy-loaded when a hint is requested or the editor opens, as its
  own chunk, never in a page's initial JS; precached by the service worker for
  offline use. It doesn't count against the puzzle page's JS budget
  ([mission](mission.md)).
- **Hint from the starts:** `mediumStart` and `easyStart` open one optimal
  solution of the authored board. While the level's start plus the moves played
  stay a strict prefix of the longer one, its next move is the hint and nothing
  is searched, with or without JS.
- **Hint:** otherwise, with JS, computed in the browser, online and offline,
  from the player's current position. "Get a hint" doesn't post: it puts
  `?hint=1` in the URL in place and the dialog runs the Worker. A hint found is
  spent by posting the board with `hint_move` and `hint_left` to the hint route,
  which sets the per-puzzle "hint used" flag cookie (path-scoped, 24 h) and 303s
  to the board with the hint; the dialog shows it without waiting for the post
  (offline it is queued like a solve). Without JS the form posts the board
  alone, and the server solves from it with the same solver and a small budget.
  It sets the flag and 303s to `?hint=1&hint_move=…&hint_left=…` when it finds a
  hint; otherwise to `?hint=1&hint_none=1` with no flag, and the dialog says "No
  hint from here". The same goes for the Worker: out of budget or time lands on
  `hint_none=1` and posts nothing; only a crash says "No hint this time". The
  solve depends only on the request, so a replay gets the same 303.
- **Allowance:** one hint per puzzle, checked from the server-rendered "hint
  used" flag. The offline puzzle page is one document for every puzzle, so it
  reads the flag cookie itself, and looks for a hint still waiting to be sent. A
  hint that can't be found isn't spent: the flag is set only with a hint in
  hand. It's trust-based, because the solver is public code anyway. The POST
  never refuses: setting the flag again is a no-op, so a replay is safe. A typed
  `?hint=1` just runs the same search, and spends only if it finds a hint. There
  is no limit in dev.
- **Language:** TypeScript, no Rust. `game/solver.ts` already packs states into
  typed arrays with a number-based visited set. Phones are limited by speed, not
  memory, and WASM's likely 1.5–2× wouldn't change which positions get a hint
  ([solver spike](spikes/solver-budget.md)).
- **Hint controls without JS:** the button posts the form as with JS. The
  server's budget is 200k states, scaled down by piece count and skipped above
  12 pieces (Nis, Ulf; a hint from the starts needs neither) (about 55 ms and ~6
  MB at five pieces; a Worker has 128 MB and no usable clock to stop on), so it
  covers ~77% of start positions and more as play goes on; the rest say "No hint
  from here".

Budgets, lower on low-end devices. Positions over the budget say "No hint
available from here":

| Use             | States | Cost                                                                |
| --------------- | ------ | ------------------------------------------------------------------- |
| Hint, phone     | 2M     | ~1.5 s on a desktop core, a few times that on a phone; ~100 MB peak |
| Hint, desktop   | 3M     | up to ~4 s; ~170 MB peak                                            |
| Editor, desktop | 3M     | ~1.5 s, ~160 MB                                                     |
| Editor, phone   | 500k   | ~40 MB                                                              |

The server's no-JS budget is under Hint controls without JS above. A hint's
Worker is stopped after 5 s, so slow devices give up on time rather than state
count. A hint shows after 3 s at the earliest; "No hint from here" can show
sooner. The editor waits 60 s. The old 7M hint budget is dropped.

With one wrong first move on a board of 7 moves or more, about 2% of positions
are over the phone's state limit; a slow phone that hits 5 s first misses more
([decision 90](decisions.md#90-a-hint-searches-longer-on-phones)).

- **Big boards may fail.** The state key is exact only up to 8 pieces: Ulf (28
  pieces) hits the time stop and Nis (15) may get an approximate hint. Accepted
  as an edge case ([decision 51](decisions.md#51-big-boards-may-fail-hints)).

## Toolchain

`fmt:check`, `lint`, `typecheck` and `test` pass in CI.

- Bun for installs, scripts and `bun test`; Vite 8, Oxlint + Oxfmt (Oxfmt
  formats the whole app), TypeScript 7 (`tsc`). Vitest is the fallback runner.
- `web/` has its own `package.json`, `bun.lock` and `tsconfig.json`. Nothing is
  shared with the Deno app's `deno.json`.
- Playwright and Oxlint always run as `bunx --bun`.
- Astro runs on Node ≥ 22.18 (dev, build, preview): `@cloudflare/config` refuses
  to load `cloudflare.config.ts` under Bun. Bun handles installs, `bun test`,
  scripts and Playwright. The Astro build runs in CI from step 2.
- Test asserts come from `@std/assert`, through the JSR mirror in `.npmrc`.
- `.astro/` stays gitignored: Astro runs `astro dev` detached when it detects an
  agent, and `.astro/dev.log` dumps the whole environment, tokens included.

## Code

Each `src/` folder imports only the layers listed; `import type` is always fine
([rule 6](rules.md)). The conventions run as the pinned Oxlint plugin
`web/plugins/skub.ts`; details are in [`web/CLAUDE.md`](../../web/CLAUDE.md).

| Folder                                             | May import                             |
| -------------------------------------------------- | -------------------------------------- |
| `game/`                                            | game                                   |
| `lib/` (client-safe)                               | lib, game                              |
| `server/` (env, cookies, auth)                     | server, lib, game, db                  |
| `db/`                                              | db, server, lib, game                  |
| `client/` (signals)                                | client, game                           |
| `sw.ts` (service worker)                           | lib, game                              |
| `components/`                                      | components, lib, game                  |
| `islands/`                                         | islands, components, client, lib, game |
| `pages/`, `layouts/`, `worker.ts`, `middleware.ts` | anything except `pages/`               |

- Imports follow the layers table (`no-restricted-imports`), so server-only code
  (env, cookie signing, auth) stays in `server/` and `game/` bundles into the
  service worker.
- Imports across folders use the `@/` alias, in two sorted groups: third-party,
  then project (`skub/use-hash-alias`, `skub/import-order`).
- No import cycles (`import/no-cycle`).
- Complexity stays within the linter's defaults (`complexity`, `max-depth`,
  `max-lines-per-function`, `max-params`). A file over a limit is grandfathered
  by name; the limit is never raised.
- `src/` file names are kebab-case (`skub/kebab-filenames`).
- `components/`, `layouts/` and `islands/` files have one runtime export, named
  after the file (`skub/single-export`, `skub/export-matches-filename`).
- Every lint disable in `src/` carries a reason (`skub/disable-needs-reason`).

## Tests

([rule 8](rules.md).)

### Unit tests

- One scenario per test: arrange, act, one assert, last
  (`skub/test-single-assert`).
- A `*_test.ts` holds only imports and top-level `test(...)` calls: zero
  fixtures, zero helpers, boards as literals. It imports only the test framework
  (`bun:test`), the assertion library (`@std/assert`) and the module under test,
  which it must import (`skub/test-top-level`, `skub/test-no-helpers`,
  `skub/test-unit-imports`, `skub/test-imports-own-module`).
- No type assertions and no non-null assertions in tests
  (`typescript/consistent-type-assertions`, `typescript/no-non-null-assertion`).
  Source functions take narrow generic contracts
  (`<T extends Pick<Board, "walls">>`), so a test arranges only what it
  exercises.
- No mocks, no component tests (`skub/no-mocks`, `skub/no-component-tests`).
- Every `src/game/` module with runtime exports has a sibling `_test.ts`
  (`skub/game-has-test`), and `src/game/**` has 100% line and function coverage
  per file, gated in `bunfig.toml`.
- No negative assertions ("X never happens"): they pass for the wrong reasons.
  Checks state the positive equality instead, and what can't is held by review.

### E2E tests

- Page tests (`src/pages/**/_e2e/`) stay on one page: one `goto`, expects only
  at the end (`skub/e2e-page-structure`). Journeys (`e2e/*-journey_test.ts`)
  span pages and don't repeat page tests.
- Locators are role and label only, so accessibility is tested through e2e
  (`skub/e2e-role-locators`;
  [decision 57](decisions.md#57-e2e-matrix-and-accessibility-through-e2e)).
- Every e2e test runs on mobile with JS and on desktop without JS, unless tagged
  `@js-only`, `@desktop-only`, `@mobile-only` or `@nojs-only`: two Playwright
  projects, `mobile` (WebKit, JS on) and `desktop-nojs` (JS off). `@offline`
  tests run only in a third, `mobile-offline` (Chromium): Playwright's WebKit
  can't load pages under `setOffline`.
- No mocks in e2e (`skub/no-mocks`; `setOffline` is fine).
- A change runs the nearest page tests of each affected route plus every journey
  (`select-e2e`; unclassified files fail).
- Tests share the database: assert deltas, never absolute aggregates. Page
  objects are thin query wrappers with no assertions.

## Platform CLI, previews and e2e

- `cf` with `cloudflare.config.ts` and `@cloudflare/vite-plugin` v2 builds, runs
  dev in workerd and deploys. No Wrangler: the custom entrypoint, the SQLite DO,
  `nodejs_compat` and secrets all live in `cloudflare.config.ts`, and the
  adapter doesn't read `wrangler.*`. The adapter's auto-added `SESSION` and
  `IMAGES` bindings are turned off.
- Previews: Workers Builds builds them (non-production branch builds, no watch
  paths), not GitHub Actions
  ([decision 69](decisions.md#69-deploy-config-lives-in-cloudflare-workers-builds-builds-previews)).
  Every push gets one, with its own store, named `<branch-slug>-<short sha>`
  (`cf previews deploy --preview-name`), at `<name>-<worker>.skub.workers.dev`.
  e2e runs against it. Because the DOs are reached through `exports`, not a
  named binding, each preview has its own storage and so starts empty: the app
  has no reset endpoint. It does have preview-only seeding endpoints
  (`POST /api/e2e/users`, `POST /api/e2e/solutions`, `POST /api/e2e/sessions`)
  behind `E2E_SECRET`, because nothing outside the Worker can write a preview's
  DOs. They are absent in production: the secret is bound only on previews,
  `resolveEnv` drops it, and they refuse when it is unset. A second preview
  named after the branch stays for humans. CI waits for the "Workers Builds:
  skub" check run on the head SHA, derives the URL from the name, waits for it
  to answer, then runs e2e. Every PR branch gets previews, lower PRs of a stack
  included; only a stack's tip (or a lone PR) runs e2e, and its e2e covers the
  whole stack. KV, D1 and R2 are shared unless bound separately. Cron triggers
  and routes target production only.
- Builds doesn't delete previews, so CI does: each push's after its e2e run (or
  once it is skipped, on lower stack PRs), each branch's when its PR closes.
  Free caps Durable Object namespaces account-wide at 100, about 6 per preview,
  so that binds before the 100 previews per Worker (500 on Paid), where
  Cloudflare deletes the least recently deployed one as a backstop.
- E2E suites are duplicated per app
  ([decision 53](decisions.md#53-e2e-suites-are-duplicated-per-app)). `web/`'s
  copy runs against the preview on `@playwright/test` under Bun with the base
  URL as config; `deno/` keeps its own suite. Ported tests are copied as they
  are; deliberate differences are listed in
  [parity.md](parity.md#deliberate-test-differences).
- Size budgets ([rule 1](rules.md)): JS ≤ 40 KB gz on the puzzle page (the
  lazy-loaded solver excluded) and ≤ 25 KB on home; CSS ≤ 16 KB gz for the entry
  and ≤ 6 KB per theme; the service worker adds ≤ 5 KB gz to the puzzle page and
  nothing to home before install. No `var(--…)` is left unresolved. See the
  [mission's budgets](mission.md).
- Budgets GET TTFB ≤ 150 ms warm from EU and solve POST ≤ 400 ms are checked by
  hand before the switch (step 7). Measured on workers.dev from Denmark: met
  (GET + 1 DO read p95 67 ms; POST + 1 DO write p95 61 ms, budget 400 ms). Cold
  first DO read 336 ms after deploy, 104 ms after 150 s idle. Single machine
  ([spike](spikes/astro-workerd.md#round-trips-deployed-from-denmark-edge-cph-do-in-ams)).

## Observability

- Tracing is Cloudflare's built-in Workers tracing
  ([decision 94](decisions.md#94-tracing-is-cloudflares-built-in-workers-tracing)):
  `observability.traces` on in the Worker config, viewed in the Cloudflare
  dashboard, kept seven days. Handler, fetch, binding and Durable Object calls
  get spans on their own. There is no `@opentelemetry/api` and no external
  backend; a custom span would use `tracing` from `cloudflare:workers`.
- Product analytics is server-side `posthog-node`, flushed with `ctx.waitUntil`,
  pageviews included (sent by the middleware for each page render); the browser
  client loads only for visitors who accepted, for replays, exceptions and web
  vitals (no autocapture, no feature flags); the `/ph` proxy stays, serving only
  the paths the client asks for, with our project's loader only, and as inert to
  our origin as a response can be (no cookies, redirects or sniffing). Every
  server event carries country, continent and timezone from Cloudflare's
  `request.cf` as PostHog's `$geoip_*` properties (nothing finer, no IP); absent
  `cf`, absent properties. For accepted visitors a server event also carries the
  replay's `$session_id`, read from PostHog's own cookie in the request and used
  only while that session is live (active within 30 minutes, started within 24
  hours); nothing else is taken from the cookie, and the id stays the app's
  tracking id.
- Outbox health: a counter of stopped rows per object, plus projection lag.

## Repo layout

Until cleanup the repo is a temporary monorepo (see
[rollout.md](rollout.md#repo-shape)):

- The new app is `web/`, beside the Deno app in `deno/`. Its source is under
  `web/src/`. Nothing imports across `deno/` and `web/`.
- `web/` copied `game/` and the portable parts of `lib/` from the Deno app and
  owns them; components and islands are ported with their flow. The puzzle
  corpus and `candidates/` are the only single-copy items until cleanup, and the
  build bundles puzzles from `../deno/static/puzzles`.
- After cleanup `deno/` is gone and `web/` keeps its name.

## Authoring tool

The puzzle authoring tool is a set of dev-only pages in the new app, excluded
from production builds: the production route list equals the public route list.

- Writes go through a dev-only Astro integration on the `astro:server:setup`
  hook, providing the save and promote endpoints. It runs in the Vite dev
  process on the host, not in workerd, and writes `candidates/*.md` and
  `static/puzzles/*.md` (in `deno/` until cleanup). The contract with the player
  app is the puzzle `.md` format and `game/`.
- Scope: candidates, their solutions (lettered, with no computed score), hand
  marks, the `/candidates` pages and the promote flow. Astro renders them,
  reusing the player app's components. Retired when community submissions
  replace it.
