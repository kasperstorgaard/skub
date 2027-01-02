# Decisions

One entry per decision from the 2026-11-24 planning session
([raw notes](2026-11-24-meeting-notes.md)), in the order they were made. The end
state is described as the rules in [rules.md](rules.md) and as the north star
design in [design.md](design.md).

## 1. Host and runtime: Cloudflare Workers

- **Date:** 2026-11-24
- **Decision:** Cloudflare Workers (workerd) is the runtime and host.
- **Alternatives:** none recorded.
- **Why:** Deno joined Cloudflare and Deno Deploy shuts down around April 2027.
  Cloudflare's path is Workers plus Durable Objects, and workerd with Deno's
  celld makes single-object DOs self-hostable, so the self-hosting path stays
  open.

## 2. Store: one SQLite Durable Object

- **Date:** 2026-11-24
- **Decision:** one SQLite-backed Durable Object (DO) holds everything. A solve
  is one `transactionSync`: insert the solution once (unique index dedup), claim
  the path, award the score.
- **Alternatives:**
  - D1: kept as the fallback.
  - Workers KV: rejected. No atomics, eventually consistent.
- **Why:** SQLite runs in the same process as the object. The four solution
  copies collapse to one row plus indexes, paths and the high score become SQL,
  and versionstamps and retry loops go away.
- **Superseded by
  [60](#60-store-entity-durable-objects-with-the-puzzle-as-the-record)**: the
  store is entity DOs, not one.

## 3. Parallel rebuild, not a bridge

- **Date:** 2026-11-24
- **Decision:** build the new app in parallel in the same repo, in its own Bun
  workspace. Shared pure code is imported, not copied. Two CI pipelines. No
  bridge.
- **Alternatives:** the first plan layered the move on `main` with Fresh as a
  bridge. Replaced.
- **Why:** Kasper: "Could just start the transition in parallel and swap when I
  am satisfied with the move (double CI until then)."
- **Superseded in part by [entry 50](#50-temporary-monorepo-no-shared-code):**
  the new app copies what it needs; no code is shared.

## 4. Toolchain: Bun

- **Date:** 2026-11-24
- **Decision:** Bun for installs, scripts and `bun test`. Vite 8, Oxlint +
  Oxfmt, TypeScript 7.
- **Alternatives:**
  - Vitest: the fallback test runner.
  - Vite+: dropped. It manages Node, which competes with Bun.
- **Why:** Kasper: "I would like to try bun if at all feasible." Deno's
  toolchain ends with the runtime. VoidZero (Vite, Vitest, Oxc) is now
  Cloudflare-owned.

## 5. Framework: Astro 7 + Preact islands

- **Date:** 2026-11-24
- **Superseded in part by [59](#59-pages-have-sub-states-not-dialogs)** in
  `web/`: Skub's own `?dialog=` router is gone.
- **Superseded in part by [75](#75-pages-load-whole-with-no-client-router):** no
  `ClientRouter`.
- **Decision:** Astro 7 (see 44) with `@astrojs/preact` and
  `@astrojs/cloudflare`. Pages are thin `.astro` shells; components and islands
  stay TSX. Shared signals move to one island root per page. Skub's own
  `?dialog=` router stays. `ClientRouter` replaces Partials. The DO is exported
  from `src/worker.ts` next to the adapter's `handle()`.
- **Alternatives:**
  - Fresh on workerd: unmaintained.
  - A Fresh fork: dead upstream.
  - Remix 3: shipped October 2026, but no `@preact/signals`, Node-only tooling,
    a beta Workers path.
  - HonoX: alpha.
  - React-based (React Router 7, TanStack Start, RedwoodSDK, vinext): over the
    JS budget.
  - SvelteKit: the most native service worker, but its adapter can't export a
    DO, dev runs through `getPlatformProxy`, and it hydrates whole routes.
  - Qwik: dropped its service worker; 2.0 still RC.
  - Mastro: 0.1.x, renders in the service worker.
  - SolidStart: not researched.
  - Solid islands inside Astro: raised; Kasper chose Preact.
  - Fallback: our own thin layer (Hono + Vite + Preact, ~800 lines).
- **Why:** Cloudflare owns Astro (2026-01-16). It runs workerd in dev, prerender
  and production, keeps Preact islands, and has a Bun recipe.

## 6. Platform CLI: `cf`

- **Date:** 2026-11-24
- **Decision:** `cf` with the Vite plugin v2, for now.
- **Alternatives:** Wrangler. Fully replaced (see 45).
- **Why:** `cf` is Wrangler's successor, built on Vite and generated from the
  full API. Wrangler gets 18 months after the `cf` beta ends. Starting on `cf`
  avoids a second tooling move.

## 7. Rust only for the solver, if its spike wins

- **Date:** 2026-11-24
- **Decision:** Rust → WASM inside the Worker for the solver only, and only if
  the spike shows it's needed. Packed states in a compact hash set, checked
  against `game/solver.ts` on a handful of puzzles (the most blockers, the
  highest `minMoves`, a few typical). A full-corpus run was judged overkill
  (Kasper, 2026-11-25).
- **Alternatives:**
  - Compact TypeScript, or a lower budget: the other spike outcomes.
  - A separate Rust API for the server: rejected.
- **Why:** the BFS is the one CPU- and memory-bound piece and the one that
  pushes against 128 MB. The rest of the server is I/O-bound and shares types
  and rules with the islands.
- **Revised by entry 37:** the solver moved to the browser. The Rust question is
  now about speed and memory on phones, not Workers limits.

## 8. One Worker, no serverless functions, no Node server

- **Date:** 2026-11-24
- **Decision:** one Worker serves pages, form POSTs, API endpoints, middleware
  and the cron. The DO is a class in the same codebase.
- **Alternatives:** Astro Actions: skipped, as they are JS-first.
- **Why:** not recorded beyond the principles: server first, simple at a glance.

## 9. Offline-first is in scope

- **Date:** 2026-11-24
- **Decision:** offline support is part of the rebuild. Pages stay
  server-rendered; the service worker only caches.
- **Alternatives:**
  - Server rendering in the service worker: rejected. Safari lacks the service
    worker `cookieStore`, the signing key can't ship, no framework support.
  - Local SQLite (WASM + OPFS) as a client DB: possible, rejected for now. Tiny
    per-player data, shared data can't go offline, heavy, a second source of
    truth.
  - Sync engines (Zero, LiveStore): client-first, break no-JS.
- **Why:** Kasper: "I like the idea of incorporating offline first in this
  revamp"; it "might force some good architecture decisions". It doesn't tip the
  framework choice, and slightly favours SQLite on the server.

## 10. Write model

- **Date:** 2026-11-24
- **Decision:** self-contained requests (the server verifies by replaying
  moves); one endpoint per write for form POST, fetch and replay; replay-safe
  via a client-made id and unique indexes; the client predicts, the server
  confirms; online-only is a short named list (hints, login, editor solve; hints
  and the editor solve left it in entry 37).
- **Alternatives:** none recorded.
- **Why:** forced by offline. Writes only add facts, so they can be eventually
  consistent with no conflict handling.

## 11. Outbox: a queue of requests in IndexedDB

- **Date:** 2026-11-24
- **Decision:** the service worker owns a queue of requests, stored in IndexedDB
  via `idb-keyval`. Replays in order on `online` and on the next navigation
  (triggers revised by entry 32); Background Sync is a Chromium bonus. 2xx
  clears, 4xx drops, network error or 5xx keeps. Path claims go by server
  receipt.
- **Alternatives:** the Cache API used as a key-value store: rejected as "too
  custom".
- **Why:** Kasper: "it should be a queue of requests, for simplicity", and a
  "tiny idb instead". It's the one exception to "server-set cookies only".
- **Amended by [77](#77-offline-keeps-solves-and-hints):** the page owns the
  queue, and Background Sync goes.

## 12. Offline scope: cache everything released

- **Date:** 2026-11-24
- **Decision:** cache every released puzzle page (~330 × ~6 KB gz ≈ 2 MB) with a
  hand-written service worker (~150 lines) and a build-time manifest (assets
  only since entry 21). HTML network-first with a ~300–500 ms timeout (~400 ms
  since entry 35); assets cache-first, old versions kept while cached pages
  reference them. Idle and good connections only, never Save-Data. An `/offline`
  page listed cached puzzles: replaced by offline Home (entry 34).
- **Alternatives:**
  - Intermittent offline only: discussed first. Longer offline needs cross-page
    progress, offline recommendations and daily rollover; caching everything
    solves the recommendation part.
  - Workbox, `@vite-pwa/astro`: not used.
  - Client-side rendering of puzzles from cached data: rejected as "too custom".
    `ClientRouter` fetches the server's HTML through the service worker instead.
- **Why:** the numbers came in small: the whole released set is about 2 MB.
- **Superseded by [entry 55](#55-offline-caches-a-set-per-visit-capped-at-50):**
  a set per visit, not every released puzzle.
- **Superseded in part by [75](#75-pages-load-whole-with-no-client-router):**
  there is no `ClientRouter`; pages still come from the server through the
  service worker.

## 13. "Play next" is a concrete link

- **Date:** 2026-11-24
- **Decision:** the server renders the pseudo-random recommendation as a link to
  `/puzzles/<slug>`, not to the `/puzzles/recommended` redirect.
- **Alternatives:** keep the redirect.
- **Why:** works without JS, saves a round trip, and lands on a cached page
  offline.
- **Revised by [entry 55](#55-offline-caches-a-set-per-visit-capped-at-50):**
  the link is picked from the player's offline set, so it lands on a cached page
  offline.

## 14. Caching

- **Date:** 2026-11-24
- **Decision:** edge-cache shared DO query results (top high score entries with
  names, path groups) for 30–60 s with stale-while-revalidate. Prerender static
  pages. Early Hints for CSS and fonts. Astro prefetch or Speculation Rules for
  the likely next page.
- **Alternatives:**
  - Edge-caching HTML: rejected. `/highscore` and the solutions pages are
    personalised.
  - Edge-caching puzzle pages: not now. They're "90% cacheable", but the
    uncached path has no store call, so a hit only saves render CPU. Settled by
    the Astro spike: warm SSR is 2–4 ms, no HTMLRewriter (see 48).
  - Server islands: rejected. They need JS.
- **Why:** keep the store off the critical path without caching anything
  personal.
- **Superseded in part by
  [entry 68](#68-shared-store-reads-arent-edge-cached):** shared store reads are
  no longer edge-cached. Early Hints and prefetch stand.
- **Superseded in part by [83](#83-no-page-is-prerendered):** static pages
  aren't prerendered.
- **Settled by [79](#79-the-service-worker-loads-the-next-page-ahead):** how
  prefetch works.

## 15. DO placement: western Europe, no replication

- **Date:** 2026-11-24
- **Decision:** one DO with `locationHint: "weur"`, no replication.
- **Alternatives:**
  - D1 read replicas with session bookmarks: not justified.
  - `jurisdiction("eu")`: available (hard, permanent); not chosen.
- **Why:** Kasper wanted the DB closest to the user "if not too complex to
  replicate". The design already keeps the DB off the critical path: pages
  render from cookies at the edge, solves are optimistic, and shared reads touch
  the DB only on the high score and solutions pages. Revisit if non-EU traffic
  grows.
- **Superseded by
  [60](#60-store-entity-durable-objects-with-the-puzzle-as-the-record)**:
  per-entity placement, the PuzzleDO stays in `weur`.

## 16. SQL tests: a few scenarios

- **Date:** 2026-11-24
- **Decision:** store code takes a minimal `exec(sql, ...params)` interface. A
  handful of scenario tests run on in-memory `bun:sqlite`.
- **Alternatives:** testing each query or the SQL library: rejected.
- **Why:** Kasper: "some, but don't start testing SQL lib, more like
  integration".

## 17. No feature freeze

- **Date:** 2026-11-24
- **Decision:** the Deno app keeps shipping. Two rules instead: a change to
  stored data on the Deno app maps itself into the import and schema in the same
  PR; UI changes land on the Deno app and get ported with their flow or after
  it.
- **Alternatives:** a freeze during the move.
- **Why:** Kasper: "don't see the need really".
- **Extended by [entry 50](#50-temporary-monorepo-no-shared-code):** a change to
  `game/` logic on the Deno app lands in both copies in the same PR, or gets a
  line in [parity.md](parity.md#game-changes-waiting-for-a-copy).
- **Revised by [entry 54](#54-a-month-long-port-puzzles-and-bug-fixes-only):**
  the Deno app ships only puzzles and bug fixes during the port. The data-drift
  check is not built; the same-PR rule stays on its own.

## 18. Transition: `next.skub.app` and a one-way import

- **Date:** 2026-11-24
- **Decision:**
  - The new Worker serves `next.skub.app`.
  - A one-way, idempotent import cron from the hourly GCS backup (bots dropped,
    `INSERT OR IGNORE`, scores rebuilt). Logging in on `next` shows the real
    account. Writes on `next` stay there.
  - The switch, when bug-free: read-only window → final import → verify counts →
    DNS. Rollback is DNS back and loses only post-switch writes.
  - The same `COOKIE_SIGNING_KEY`, so signed cookies survive. Auth sessions were
    expected to drop (one re-login); entry 23 imports them instead. **Revised by
    [entry 61](#61-legacy-cookies-keep-every-player-at-the-switch):** the new
    app also reads the legacy `auth_session` and `user_id` cookies. **Revised by
    [entry 62](#62-the-new-app-signs-cookies-with-its-own-key):** the new app
    signs with its own key; signed cookies are rebuilt, not reused.
  - The ~1M bot `user` records don't move.
- **Alternatives:** a routing Worker on `skub.app` with a feature flag:
  rejected. It adds a hop and a moving part in front of production.
- **Why:** Kasper: "parallel builds, a data transfer/backup one way and a
  feature flag/separate url. Then I can switch when the bugs are eradicated."
- **Superseded in part by [85](#85-the-import-is-run-by-hand):** no import cron.
- **Superseded in part by
  [97](#97-nextskubapp-is-a-switch-day-rehearsal-not-a-test-environment):**
  `next.skub.app` is attached only on the day of the switch.

## 19. The authoring tool is ported before the switch, as dev-only pages

- **Date:** 2026-11-24
- **Decision:** the puzzle authoring tool (candidates, scoring, the metric
  catalog, calibration scripts, the `/candidates` routes and the promote flow)
  moves into the new app before the switch, like every other flow.
  - Dev-only pages rendered by Astro with the new app's UI.
  - A dev-only Astro integration (`astro:server:setup`, in the Vite dev process
    on the host, not in workerd) provides the save and promote endpoints that
    write `candidates/*.md` and `static/puzzles/*.md` (in `deno/` until
    cleanup).
  - Excluded from production builds.
  - After the switch, the Deno app is deleted entirely.
  - Its contract with the player app is the puzzle `.md` format and the new
    app's `game/` code. It retires when community submissions replace it.
- **Alternatives:** both replaced the same day:
  - Keeping it on Deno for good, trimming the Deno app down to it.
  - Moving it after the switch, with the Deno app kept locally until then.
- **Why:** Kasper: "Everything gets ported before cutover, even local flows." He
  needs the tool until community submissions come in, and it stays in the repo
  to reuse the player app's UI. Which framework drives it doesn't matter.
- **Superseded in part by [104](#104-the-authoring-tool-computes-no-score):**
  scoring, the metric catalog and the calibration scripts are dropped.

## 20. CSS budget: what CI enforces today

- **Date:** 2026-11-24
- **Decision:** the entry CSS stays ≤ 16 KB gz and each theme ≤ 6 KB gz, as
  `scripts/check-css.ts` enforces.
- **Alternatives:** 14 KB gz (from the notes) and 15 KB gz (TODO.md, the
  frontend skill).
- **Why:** the notes, TODO.md, the skill and CI disagreed. CI is the one that's
  enforced.

## 21. Released puzzles come from an endpoint, not the build

- **Date:** 2026-11-24
- **Decision:** the service worker's build manifest holds assets only. The
  released puzzle list comes from a small server endpoint, e.g.
  `/puzzles/released.json`, cacheable until the next release and never listing
  unreleased slugs. The service worker fetches it on activate and, when online,
  at most once a day, then caches any pages it doesn't have yet.
- **Alternatives:** released puzzle URLs in the build manifest: rejected.
- **Why:** a puzzle releases every day without a deploy, so a build-time list
  lags until the next deploy.
- **Superseded by [entry 55](#55-offline-caches-a-set-per-visit-capped-at-50):**
  the server picks each visit's set and lists it in a cookie, so the service
  worker needs no endpoint. The endpoint is dropped.

## 22. A solve invalidates its path groups in its colo

- **Date:** 2026-11-24
- **Decision:** the viewer's own solutions are always a direct DO read, never
  cached. On a solve, the Worker deletes that puzzle's cached path-group entry
  in its colo (Cache API `delete`).
- **Alternatives:** live with the 30–60 s TTL for everyone.
- **Why:** read-after-write matters on solve → solutions page. The player's next
  request usually hits the same colo, so they see their path at once. Other
  players may lag by up to the TTL, which is fine.
- **Superseded by [entry 68](#68-shared-store-reads-arent-edge-cached):** with
  no cache there is nothing to delete; a solve is visible on the next read.

## 23. Schema gaps closed, auth sessions imported

- **Date:** 2026-11-24
- **Decision:**
  - Editor drafts become a `draft` column on `user`.
  - `oauth_state` gets an `expires_at` column, checked on consume (replacing
    KV's `expireIn`).
  - **Superseded in part by
    [60](#60-store-entity-durable-objects-with-the-puzzle-as-the-record):**
    drafts live in the PlayerDO profile; `oauth_state` is a signed cookie.
  - `auth_session` is imported, so nobody has to log in again at the switch.
    **Revised by
    [entry 61](#61-legacy-cookies-keep-every-player-at-the-switch):** importing
    the sessions is not enough, the new app must also read the cookie.
  - `node:zlib`, used for the progress cookie, runs under `nodejs_compat`, to be
    confirmed in the Astro spike.
- **Alternatives:** dropping sessions at the switch (one re-login).
- **Why:** these were the stored data and runtime couplings the first plan
  didn't place.

## 24. E2E first for uncovered flows

- **Date:** 2026-11-24
- **Decision:** a flow with no e2e today gets lean e2e written against the Deno
  app before it's ported: core outcome only, seeded state, existing conventions.
  The test passes on the Deno app, then on the flow's preview. Login seeds a
  session rather than driving Auth0.
- **Alternatives:** write the tests only on the new app.
- **Revised by entry 53:** the tests are copied to `web/` when the flow is
  ported.
- **Why:** the e2e suite is the parity check. A test that never ran on the Deno
  app can't show the port matches it.

## 25. Retro themes are cut

- **Date:** 2026-11-24
- **Decision:** the new app ports skub, the other original colour themes
  (dracula, acid, catppuccin, solarized-light, ember) and high-contrast. The
  retro themes (matrix, discman, geocities, sash, riso, digicam, dookie, and the
  retired moquette) are cut, not deferred. Players with a retro theme fall back
  to skub, the existing fallback. The Deno app keeps them until the switch, with
  no freeze. (Frozen with the rest of the Deno app by entry 54.)
- **Alternatives:** porting them, or deferring them.
- **Why:** Kasper: "Little chance they get maintained really, is the main risk."

## 26. Streak and skill stay

- **Date:** 2026-11-24
- **Decision:** the streak is ported as is. The skill level is ported too, as
  the engine to build onboarding on.
- **Alternatives:** cutting either in the "kill your darlings" review.
- **Why:** Kasper: "Streak 100% stays, and skill is a good engine to tie into
  and evolve for onboarding."
- **Amended by [67](#67-levels-replace-flash-and-skill-before-the-switch):** the
  skill level is retired in `web/`. Nothing assesses or stores it, and the
  `difficulty` label is only written to puzzle files for Deno. The tutorial is
  done when the stored `tutorialDone` says so (tutorial solve or "I'm ready") or
  the progress cookie holds any solve.

## 27. Client/server alignment invariants

- **Date:** 2026-11-24
- **Superseded in part by [59](#59-pages-have-sub-states-not-dialogs)** in
  `web/`: `getDialog(url, player)` becomes the page's state function.
- **Decision:** seven invariants keep the client and server on one path (see
  [design.md](design.md#clientserver-alignment)): every write answers with a
  303; the URL is the only navigational state; requests are self-contained; one
  pure function in `game/` per derived view of the URL; JS changes presentation,
  not outcome; the open dialog is `getDialog(url, player)`; redirect targets
  depend only on the request and static data.
- **Alternatives:** today's shape, where some flows take a JSON branch with JS
  and a 303 branch without, and the client shadows server state in signals.
- **Why:** Kasper: "some flows diverge on client/server… Wins on simplicity for
  sure". The first version had the service worker answer an offline write with
  the server's redirect (`getSolveRedirect`); replaced by entry 32. Alignment 7
  stays as good practice for the server.

## 28. The Flash variant lives in the URL

- **Date:** 2026-11-24
- **Amended by [92](#92-flash-cant-be-played):** `web/` no longer plays, hints
  or saves the variant.
- **Decision:** the Flash variant is `?variant=flash` in the URL and is sent
  with the solve. The server never reads the Flash cookie to decide what a URL
  or a solve means; a Flash cookie may remember the mode, to choose which URL
  the player is sent to. `?flash=1` is not the variant: it is the independent
  sub-state that asks for the Flash dialog (alignment 6, decision 59).
- **Alternatives:** today's Flash cookie as the source of the variant.
- **Why:** follows from alignment 2 and 3. It fixes the TODO "A solve saves as
  the variant it was played": a back/forward cache restore or a second tab can
  no longer pair one variant's board with the other's cookie.

## 29. Outcome dialogs are derived at render

- **Date:** 2026-11-24
- **Superseded by [59](#59-pages-have-sub-states-not-dialogs)** in `web/`: no
  `?dialog=`; sub-states, not dialogs.
- **Decision:** outcome dialogs (the name form, the first-stars explainer, the
  celebration) are derived by `getDialog(url, player)` on every render, not
  encoded in the redirect. An explicit `?dialog=` still wins.
- **Alternatives:** today's redirect of any solved board to `?dialog=solution`.
- **Why:** follows from alignment 6 and 7. It fixes the TODO "Reloading a solved
  board shows the celebration": a named player who reloads gets the celebration,
  not the name form.

## 30. JSON write branches are deleted

- **Date:** 2026-11-24
- **Decision:** every write endpoint loses its JSON branch: hint, Flash,
  feedback, solve and the tutorial's auto-post. Islands submit the same
  `FormData` through `submitForm()` and follow the 303 in place.
- **Alternatives:** keeping two representations per write.
- **Why:** follows from alignment 1 and 5. One path to test, and no-JS and JS
  land on the same page by construction.

## 31. No further cuts for now

- **Date:** 2026-11-24
- **Decision:** beyond the retro themes, everything ports with its current
  outcome. The proposed simplifications are paused: cut Panel/ActionsPanel,
  collapse feedback and rating, a plain archive list instead of the calendar and
  scroller, and dropping the redirect routes and the print panel.
- **Alternatives:** trimming them in the port.
- **Why:** Kasper: "Let's not cut more right now. Simplifications paused." The
  alignment invariants and the "next" link still apply where they already change
  mechanism.

## 32. Offline writes answer 202 and stay in place

- **Date:** 2026-11-25
- **Decision:**
  - Each write is an action descriptor in `game/actions/` (`path`,
    `parse(form)`, `redirect(input)` for the server, `offline` flag). The
    service worker's allowlist is the actions flagged `offline`, and it runs the
    shared validity check before queueing.
  - A write gets a ~5 s timeout before it counts as offline. Offline, the
    service worker queues it in IndexedDB and answers 202 Queued. `submitForm()`
    stays on the page and shows the outcome in place.
  - Replays are idempotent. Triggers: the page relays `online`, any successful
    request drains the queue first, Background Sync on Chromium. After a sync,
    open pages hear about it and "saved on this device" becomes "saved".
- **Alternatives:** the service worker answering with
  `Response.redirect(getSolveRedirect(...), 303)` to a cached page (entry 27's
  first version): replaced.
- **Why:** tunnels hang rather than fail, so a timeout is needed. Staying in
  place needs no synthetic redirect and no cached target page.
- **Amended by [77](#77-offline-keeps-solves-and-hints):** the page queues and
  sends, not the service worker, so there is no 202.

## 33. No cross-page pending overlay, for now

- **Date:** 2026-11-25
- **Decision:** the service worker can't set cookies (no signing key, and
  browsers ignore `Set-Cookie` on synthetic responses), so cookies only change
  from the server's response on replay. Other cached pages show stale progress
  until the next online render.
- **Alternatives:** a client-side overlay of pending solves on every page.
- **Why:** it can be added later if it's missed.

## 34. Offline Home instead of an offline page

- **Date:** 2026-11-25
- **Decision:** `/` is precached on install. Offline Home is
  `/?offline&return=<url>`, served from the cached Home. It dims links to
  uncached pages, shows "N solves will sync when you're back", and offers to
  return to `return` once online. The offline solution dialog shows placeholder
  stars, "saved on this device", "Next puzzle" and "More puzzles" (no "See
  solutions"). Hints said "Hints need a connection" (replaced by entry 37: hints
  work offline).
- **Alternatives:** a dedicated `/offline` page listing cached puzzles:
  replaced.
- **Why:** Kasper: "an offline version of Home instead of dedicated offline
  page". `return` lives in the URL, as all navigational state does.
- **Revised by [entry 55](#55-offline-caches-a-set-per-visit-capped-at-50):**
  only the day's offline set is cached, so most links dim offline.
- **Amended by [77](#77-offline-keeps-solves-and-hints):** it lists the cached
  puzzles.
- **Amended 2026-12-26:** the way back is a link in the line on top, not a
  dialog, which would cover the list.
- **Superseded by [80](#80-offline-is-a-dialog-not-a-home-page):** offline Home
  is gone.

## 35. The offline overlay opens on timeout or failure

- **Date:** 2026-11-25
- **Decision:** navigation is network first; on failure or after ~400 ms the
  cached copy is served. With no cached copy, a `ClientRouter` navigation that
  fails or is still pending after ~3 s opens a global overlay ("Waiting for
  connection…" plus "Play offline"). If the request completes, the navigation
  continues and the overlay closes. A full page load with no cached copy gets
  offline Home.
- **Alternatives:** an overlay keyed to a list of routes that can't work offline
  (high score, solutions, profile).
- **Why:** Kasper: "Might be on offline after a timeout or a failed navigation."
  Keyed to what actually happens, not a route list, so cached pages just work
  and the player may choose to wait.
- **Superseded in part by [75](#75-pages-load-whole-with-no-client-router):**
  the overlay is dropped. Network first with the cached fallback, and offline
  Home, stand.
- **Amended 2026-12-26:** ~3 s for every page, no ~400 ms. The stand-in is no
  longer a copy of the page
  ([78](#78-the-device-keeps-puzzles-not-their-pages)): it has no level choice,
  so only a connection that hangs should lead there.

## 36. The name is queued with the solve

- **Date:** 2026-11-25
- **Decision:** a player without a name gets the name form offline too. The name
  is queued with the solve, replayed in order, and the dialog shows their local
  (pending) name.
- **Alternatives:** skip naming offline and ask once back online.
- **Why:** Kasper: "Queue, your local name." It's one more queued write and the
  player sees no difference.

## 37. The solver moves to the browser; hints need JS

- **Date:** 2026-11-25
- **Decision:**
  - No BFS on the server. The solver runs only in a Web Worker started by the
    page, never in the service worker (it can't start workers, and a long solve
    would block every fetch).
  - The hint dialog computes the hint in the Web Worker, online and offline. The
    hint POST only records the spend; it's offline-capable and queued. The
    allowance (one per puzzle) is checked from the server-rendered "hint used"
    flag and is trust-based; the POST sets the flag and never refuses, so a
    replay is a no-op. A lower budget applies on low-end devices ("No hint
    available from here").
  - Without JS the server solves the hint (see the amendment below).
  - The editor solves in the same Web Worker. `POST /api/solve` and the streamed
    solve are removed.
  - Submit and solve stay cheap on the server: replay the moves, stars from the
    static minimum moves.
  - The solver is lazy-loaded, precached for offline, and outside the 40 KB page
    budget.
- **Alternatives:** a small server solver kept only for no-JS hints: rejected
  here, then adopted (amendment below).
- **Why:** Kasper: "Let's actually go option 2: hints need js". The server
  becomes I/O-only, the Workers memory risk goes, and hints work offline. The
  solver is public code, so a trust-based allowance gives nothing away.
- **Amended 2026-12-19:** the server solves, but only for no-JS hints, with a
  small budget (200k states, scaled down by piece count) well under the Worker's
  memory and CPU limits. The Web Worker stays for JS, online and offline; the
  Worker posts the spend only after it finds a hint (with `hint_move` and
  `hint_left`), and the server never solves that post. Hints now work without JS
  and rule 2's exception is the editor alone. Kasper: "we can have both worker
  and server side separately". The `POST /api/solve` and the streamed solve stay
  removed; the memory risk is bounded by the budget rather than gone.
- **Amended 2026-12-20:** a hint that can't be found isn't spent. Kasper's call:
  "No hint from here" no longer costs the player their one hint. The flag is set
  only with a hint in hand: the server solves first, and with JS the Worker
  finds the hint before the spend is posted. With JS "Get a hint" opens
  `?hint=1` in place and posts nothing, so the Worker's answer is the spend (a
  write that depends only on its request, so rule 4 holds). This replaces "the
  hint POST only records the spend, before the dialog searches".

## 38. Shared tests use `node:test`

- **Date:** 2026-11-25
- **Decision:** shared tests import `test` from `node:test`, so one file runs
  under both `deno test` and `bun test` during the transition. `@std/assert`
  stays, from npm (`@jsr/std__assert`). The port is scripted.
- **Alternatives:** `bun:test` (fails under Deno, "Unsupported scheme bun"), or
  `bun:test` mapped to a 3-line shim in `deno.json`: works, but needs a shim and
  an import map entry.
- **Why:** the [Bun toolchain spike](spikes/bun-toolchain.md): `node:test` needs
  no shim, no import map entry and no new file. The sample ran 147/147 on both
  runtimes.
- **Superseded by [entry 50](#50-temporary-monorepo-no-shared-code):** no test
  runs under both runners. The new app's tests use `bun:test`; `@std/assert`
  stays from npm, so the port is still a scripted import swap.

## 39. The repo root is the Bun workspace root

- **Date:** 2026-11-25
- **Decision:** the repo-root `package.json` is the Bun workspace root, with the
  new app as a member. Deps used by both sides are pinned to the same version in
  `deno.json` and `package.json`. `bun.lock` is committed.
- **Alternatives:** an app-local `package.json` only: it can't resolve `@std/*`
  for root-level `game/`.
- **Why:** Bun resolves bare specifiers by walking up from the importing file,
  so `game/` needs a root `node_modules`. In the spike, an unpinned
  `@playwright/test` moved Deno's Playwright from 1.59.1 to 1.65.1, which needs
  a different Chromium.
- **Superseded by [entry 50](#50-temporary-monorepo-no-shared-code):** there is
  no root `package.json`. `web/` has its own `package.json` and `bun.lock`, and
  no dep is pinned in both apps.

## 40. Server-only code leaves `game/` in step 1

- **Date:** 2026-11-25
- **Decision:** in step 1, `game/cookies.ts`, `game/profile-cookie.ts` and
  `game/progress-cookie.ts` move out of `game/` or take env and signing as
  parameters; `loader.ts` and `solver-queue.ts` get `isDev` injected; `names.ts`
  uses a JSON import. Then the `game/` boundary rule is turned on.
- **Alternatives:** none recorded.
- **Why:** the boundary rule flags 7 violations today (env and cookie signing
  imported into `game/`), and `game/` must bundle into the service worker.
- **Revised by [entry 50](#50-temporary-monorepo-no-shared-code):** this applies
  to the new app's copy of `game/` only. The Deno app's `game/` stays as it is.

## 41. One formatter per file until cleanup (proposed)

- **Date:** 2026-11-25
- **Status:** proposed by the lead, never confirmed. Superseded by
  [entry 50](#50-temporary-monorepo-no-shared-code): no file is shared, so each
  app keeps its own formatter.
- **Decision:** `deno fmt` owns the Deno app and shared code until cleanup.
  Oxfmt owns only the new app's directory. Shared code is reformatted once by
  Oxfmt at cleanup.
- **Alternatives:** reformat shared code with Oxfmt now (54 files) and swap
  `deno fmt --check` for Oxfmt in the Deno CI.
- **Why:** the two formatters can't both pass on one file: after Oxfmt,
  `deno fmt --check` still fails 24 files.

## 42. The solver stays TypeScript, with device-sized budgets

- **Date:** 2026-11-25
- **Decision:** no Rust. Hint budgets are 500k states on phones and offline, 3M
  on desktop; the editor keeps 3M on desktop and gets 1M on phones; the page
  stops the worker after ~1.5 s. The 7M hint budget is dropped.
- **Alternatives:** compact TypeScript (a tighter visited set: 15–25% less
  memory but 1.3–1.6× slower), Rust → WASM.
- **Why:** the solver spike. `game/solver.ts` is already compact; phones are
  limited by speed, not memory, and neither alternative changes which positions
  get a hint. Phone figures are estimates until Kasper measures on a real phone.
- **Revised by [entry 90](#90-a-hint-searches-longer-on-phones):** a hint gets
  2M states on phones and 5 s. The editor was built with 500k on phones, not 1M.
- **Revised by [entry 51](#51-big-boards-may-fail-hints):** no phone
  measurement. The figures stay estimates; the ~1.5 s stop is the guard.
- **Amended 2026-12-26:** offline has no budget of its own. The search runs in
  the browser either way, so a lower limit would only cost a desktop hints it
  can find (lead's call).

## 43. The solver's state key handles any piece count

- **Date:** 2026-11-25
- **Decision:** fix the state key in step 1 so it's exact for any number of
  pieces.
- **Why:** it's exact only up to 8 pieces. On Ulf (28 pieces) nearly every key
  collides and a hint never finishes; on Nis (15) two positions can be taken as
  one. Found by the solver spike; it affects today's server too.
- **Revised by [entry 50](#50-temporary-monorepo-no-shared-code):** step 1 fixes
  the new app's copy only. The live Deno app needs its own `fix/` branch.
- **Superseded by [entry 51](#51-big-boards-may-fail-hints):** no fix on either
  app.

## 44. Astro 7.4+ with `@astrojs/cloudflare` 15

- **Date:** 2026-11-25
- **Decision:** Astro 7.4+ with `@astrojs/cloudflare` 15 (beta), not Astro 6.
- **Why:** the Astro spike. `cf` and Vite plugin v2 need adapter 15, which needs
  Astro ≥ 7.4. Astro 6's adapter (v13) only supports Wrangler and plugin v1.

## 45. No Wrangler

- **Date:** 2026-11-25
- **Decision:** `cf` and Vite plugin v2 do everything. `cloudflare.config.ts`
  holds the custom entrypoint, the SQLite DO, `nodejs_compat` and secrets. The
  auto-added `SESSION` and `IMAGES` bindings are turned off.
- **Why:** the Astro spike. Adapter 15 doesn't read `wrangler.*` at all.

## 46. Astro runs on Node; Bun does the rest

- **Date:** 2026-11-25
- **Decision:** `astro dev`, `build` and `preview` run on Node ≥ 22.18. Bun
  handles installs, `bun test`, scripts and Playwright.
- **Why:** `@cloudflare/config` refuses to load `cloudflare.config.ts` under
  Bun.

## 47. Schema version in a table

- **Date:** 2026-11-25
- **Decision:** migrations track the schema version in a `schema_version` table.
- **Why:** DO SQLite refuses `PRAGMA user_version` (`SQLITE_AUTH`).

## 48. Puzzle pages aren't edge-cached

- **Date:** 2026-11-25
- **Decision:** puzzle pages render per request; no cached shell, no
  HTMLRewriter.
- **Why:** warm SSR is 2–4 ms in workerd, far under the ~20 ms threshold.

## 49. The service worker precaches the whole build and keeps old builds

- **Date:** 2026-11-25
- **Decision:** precache every hashed asset of the build, not just the solver.
  Every page carries an `x-build` header; per-build asset lists live in
  IndexedDB and are pruned on activate.
- **Why:** the offline spike. A cached page must hydrate offline, and an old tab
  must keep loading its own assets after a deploy.
- **Amended 2026-12-26:** no lists and no IndexedDB. Each build has its own
  cache, pruned whole on activate, by the builds of open tabs: the cache already
  is the list of a build's assets.

## 50. Temporary monorepo, no shared code

- **Date:** 2026-11-25
- **Revised by entry 53:** the e2e suite is duplicated per app, not single-copy.
- **Decision:**
  - The repo split is the first PR (rollout step 0). The Deno app moves
    unchanged into `deno/`; the new app lives in `web/`. Each owns its whole
    toolchain. There is no root `package.json` or `deno.json`; the root keeps
    only repo-wide files.
  - No shared code. The new app copies what it needs from the Deno app once and
    then owns it. Nothing imports across `deno/` and `web/`.
  - Drift is handled by a rule, like data drift: a change to `game/` logic on
    the Deno app lands in both copies in the same PR, or gets a line in
    [parity.md](parity.md#game-changes-waiting-for-a-copy). No automated diff
    check; the copies differ on purpose.
  - Data keeps one copy until cleanup. The puzzle corpus and `candidates/` stay
    in `deno/`, which reads them from disk; the new app bundles puzzles at build
    time from `../deno/static/puzzles`. The e2e suite was the one other
    single-copy item. **Revised by entry 53:** it is duplicated per app.
  - One set of workflows at the root, with path filters per app.
  - Cleanup deletes `deno/`. `web/` keeps its name.
- **Alternatives:**
  - The root Bun workspace with shared imports (entries 3, 38, 39 and 41):
    superseded.
  - `apps/deno/` and `apps/web/`: an extra level that pays off only with more
    apps or shared packages.
  - Deno at the root and the new app in `next/`, excluded in `deno.json`: the
    fallback if Deno Deploy couldn't set an app directory. It can (confirmed
    2026-11-27).
- **Why:** the spikes showed what sharing across two runtimes costs: deps pinned
  in both `deno.json` and `package.json` (the Playwright skew), a formatter
  split (two formatters can't both pass one file), one shared 467 MB
  `node_modules`, the `node:test` port, 38 `tsc` errors from Deno globals,
  Oxlint ignoring `deno-lint-ignore`, and server-only code having to leave
  `game/` before the new app can use it. The new app also diverges on purpose
  (solver in the browser, the cookie split, one island root, retro themes cut,
  `ClientRouter`), so shared UI was worth less than assumed. Kasper: "I propose
  a temporary monorepo. Where we put deno under it's own app and the other too.
  No shared code, just slow duplication/parity with shared CI".

## 51. Big boards may fail hints

- **Date:** 2026-11-27
- **Decision:** no state-key fix on either app. Boards over 8 pieces are an edge
  case and their hints may fail: Ulf hits the time stop, Nis may get an
  approximate hint. No real phone measurement either; the phone budget stays an
  estimate.
- **Alternatives:** the exact key from entry 43, on both apps.
- **Why:** Kasper: "let's not worry about Ulf. For the future, we let it fail.
  It's an edge case".

## 52. Reach the DO through `exports`, previews through `cf previews`

- **Date:** 2026-11-27
- **Decision:** the Worker reaches the DO with `exports.Store` (since
  [60](#60-store-entity-durable-objects-with-the-puzzle-as-the-record) this
  covers every DO class) from `cloudflare:workers`, never a named binding, so
  each preview has its own storage. Per-branch previews are
  `cf previews deploy --preview-name <branch>`, at
  `<branch>-<worker>.skub.workers.dev` until `next.skub.app` and branch naming
  are settled.
- **Revised 2026-12-04:** each push also gets its own preview
  (`<branch>-<short sha>`), so e2e starts on empty DOs with no reset endpoint;
  the branch preview stays for humans.
- **Superseded in part by
  [69](#69-deploy-config-lives-in-cloudflare-workers-builds-builds-previews):**
  Workers Builds, not CI, deploys the previews (the 2026-12-04 revision's
  per-push and branch previews stand), and their secrets come from Cloudflare,
  not the workflow's `--secrets-file` built from GitHub secrets. Every PR gets
  previews, not only a stack's tip, and CI cleans up all of them, replacing the
  2026-12-09 tip-only claim and the new-tip deletion of the old tip's branch
  preview.
- **Revised 2026-12-09:** CI deletes previews: the push's after its e2e run, the
  branch's when the PR closes. Each preview holds a Durable Object namespace per
  class, and Free caps them at 100 per account, which deploys hit after a
  handful of pushes. Eviction at 100 previews per Worker is only a backstop; a
  preview a cancelled run leaves behind holds its namespaces until then. Only a
  stack's tip (no open PR uses its branch as base; a lone PR is its own tip)
  gets previews and e2e; lower PRs get unit checks, and the tip's e2e covers the
  whole stack. A new tip deletes its base's branch preview, the old tip's.
- **Alternatives:**
  - A named DO binding: previews share the main Worker's storage. A reset on a
    preview wiped main in the spike.
  - A separate Worker per branch.
  - `wrangler preview`.
- **Why:** the [Astro spike](spikes/astro-workerd.md): `exports` isolates each
  preview, `deleteAll()` works per preview and `locationHint: "weur"` holds on
  previews.

## 53. E2E suites are duplicated per app

- **Date:** 2026-11-27
- **Decision:**
  - Each app has its own e2e suite, like its code. `deno/` keeps its suite as is
    (Deno test runner, `npm:playwright`, run against the Deno app's branch URL).
    `web/` gets a copy ported to `@playwright/test` under Bun
    (`bunx --bun playwright test`), run against the new app's preview URL. Each
    runs in its own app's CI jobs.
  - **Parity rule:** a ported flow's tests are copied as they are. An assertion
    changes only where the behaviour deliberately differs, with a line in
    [parity.md](parity.md#deliberate-test-differences).
  - New tests for uncovered flows are written in `deno/` first (entry 24), then
    copied when the flow is ported.
  - The parity report compares the two suites' results flow by flow. **Revised
    by [entry 54](#54-a-month-long-port-puzzles-and-bug-fixes-only):** not
    built; [parity.md](parity.md) and each app's CI results are the record.
  - The e2e seed and reset endpoints exist on both apps. **Revised:** reset is
    Deno-only; `web/` previews start empty. Both apps have the seeding endpoints
    (`POST /api/e2e/users`, `POST /api/e2e/solutions`), preview-only on `web/`.
  - Cleanup deletes `deno/` with its suite; nothing moves.
  - The puzzle corpus and `candidates/` stay the only single-copy items.
- **Alternatives:** one suite in `deno/` run against both URLs (the earlier
  plan; entry 50's single-copy exception), moving to `web/` at cleanup.
- **Why:** Kasper: "I was thinking the e2e gets split and duplicated too btw".
  Each suite keeps its own toolchain, `deno/` needs no `package.json`, and
  `@playwright/test` never has to run inside `deno/`.

## 54. A month-long port, puzzles and bug fixes only

- **Date:** 2026-11-27
- **Decision:** the port is planned to take about a month with agents. During it
  the Deno app ships only puzzles and bug fixes. The transition rules and the
  harness stay as planned, except as revised below.
- **Alternatives:** no freeze (entry 17).
- **Why:** Kasper: "with agents, I don't think the port should take more than a
  month. And for that time I will only be shipping puzzles and bugfixes".
- **Harness scope:** keep the existing tooling, add none just for parity. The
  data-drift check, the parity report and the solver parity check are cut; the
  same-PR rule stays as a written rule. The import cron stays: Kasper tests
  `next` for days on near-live data ("Maybe we do need the import Cron in the
  end. When I will be testing the app for some days"). Test for each item: does
  it outlive the switch or guard the new app? Kasper: "The existing tooling
  should be kept, but not new tooling just for parity. The harness was meant as
  a guardrail / help for the new app and the future."
- **Superseded in part by [85](#85-the-import-is-run-by-hand):** the import cron
  goes too.

## 55. Offline caches a set per visit, capped at 50

- **Date:** 2026-11-27
- **Decision:** the service worker no longer caches every released puzzle. Each
  visit adds a small set of puzzle pages (~10 × ~6 KB gz ≈ 60 KB), in the
  background as before: idle and good connections only, never Save-Data.
  - A visit is the first page load of the day, so the set refreshes daily.
  - The server picks the set with a pure, unit-tested function in `game/`, from
    the released puzzles and the progress cookie: 10 random released puzzles the
    player hasn't solved, plus the daily puzzle. No handpicked starter list: the
    tutorial covers a new player's start and is cached with the first set.
  - The set lives in a small signed cookie. The page lists the slugs and the
    service worker caches those pages.
  - "Play next" picks from the set, so a cached page's baked link always lands
    on a cached page offline.
  - Cached puzzle pages accumulate across visits, capped at 50. Over the cap,
    solved puzzles go first, then the oldest.
  - Offline Home keeps dimming uncached links, so the rest of the archive shows
    as unavailable offline.
  - The released puzzle list endpoint (entry 21) is dropped.
- **Alternatives:** cache every released puzzle (entry 12).
- **Why:** Kasper: "let's not download all puzzles, just 10 per visit. First
  visit you have x to play, including in "up next" and we can even handpick if
  we want. Next time 10 random, etc."; then "Sounds good, including the 50
  limit"; then "Could also just keep it simple really. The current tutorial
  handles the first 3. Rest random". About 60 KB per visit instead of ~2 MB is
  kinder on mobile data, and less is lost when Safari evicts storage.
- **Amended by [77](#77-offline-keeps-solves-and-hints):** the tutorial isn't
  cached, and a new player's onboarding puzzles come first in the set.
- **Amended by [78](#78-the-device-keeps-puzzles-not-their-pages):** the set's
  puzzles are saved, not their pages, and there is no cap.

## 56. PR 0.5: rules and guardrails before the port

- **Date:** 2026-11-27
- **Decision:** a new step 0.5 between the repo split and the core copy.
  - `architecture.md` is rewritten as numbered, checkable rules, each naming
    what enforces it (lint rule, build check, unit test, e2e test, or review).
    Note: since then the rules live in `rules.md` and `architecture.md` is
    folded into `design.md` as the north star.
  - The bare `web/` toolchain lands with it, no app yet: `package.json`,
    `bun.lock`, `tsconfig.json`, the Oxlint config with Skub's plugin, the
    `@playwright/test` config and the CI job.
  - Play and solve (the first flow in step 4) may amend a rule; later flows
    follow the settled rules. Step 4 stays one PR per flow.
- **Alternatives:** the toolchain and CI in step 2, rules written as the flows
  are ported.
- **Why:** Kasper: "I like the one flow at a time. But PR 0.5 should be the
  North Star in depth and harness then. Tight rules on architecture and the
  tooling to enforce them." Enforcement runs from the first commit of step 1.

## 57. E2E matrix and accessibility through e2e

- **Date:** 2026-11-27
- **Decision:** applies to `web/`'s suite only; the Deno suite is untouched.
  - Two Playwright projects: `mobile` (phone viewport, touch, JS on, WebKit with
    an iPhone profile) and `desktop-nojs` (desktop Chromium, JS off). The WebKit
    choice is the lead's suggestion: Safari-engine coverage on every PR.
  - Every test runs in both unless tagged `@js-only` (offline, hints, solver),
    `@desktop-only` / `@mobile-only` (layout) or `@nojs-only` (rare no-JS
    fallbacks); each project uses `grepInvert` on the tags it doesn't cover.
    Adding tags is part of the port to `@playwright/test`, not a deliberate test
    difference.
  - Accessibility is tested through e2e. Tests use role and label locators only
    (`getByRole`, `getByLabel`), never CSS selectors, so each test also checks
    accessible names. A few lean tests cover keyboard play, focus into and out
    of dialogs, and skip links.
- **Alternatives:** axe-core scans; one JS-on desktop project.
- **Why:** Kasper: "I like the nojs parity/matrix test. Could be a js on phone
  no js desktop thing, with fixtures/ tags for the ones that are not in scope
  for desktop/mobile/nojs", and "I like accessibility to be tested by E2E, not
  axe." It enforces that JS changes presentation, not outcome.

## 58. Flows stay as they are during the port

- **Date:** 2026-11-27
- **Decision:** the new architecture, the same product. Today's JS-enabled flows
  are the reference for behaviour and look. The 303 writes or the no-JS focus
  may change a flow slightly; each change is logged as a deliberate test
  difference. Product and design changes come after the switch.
- **Alternatives:** room for small improvements per flow during the port.
- **Why:** Kasper: "Flows stay the same overall. Maybe the 303 or nojs focus
  changes them slightly, but the current js enabled flows are the guideline of
  what we want". It keeps the copied e2e tests a real parity check.

## 59. Pages have sub-states, not dialogs

- **Date:** 2026-11-28
- **Decision:** applies to `web/`; the Deno app keeps `?dialog=`.
  - Each page with sub-states has one pure state function in `game/`, e.g.
    `getPuzzleState(url, player)`. It returns the page's sub-state, never "which
    dialog is open". Whether a sub-state renders as a dialog is the component's
    choice.
  - A param holds only what can't be derived. Two kinds of sub-state:
    - **Independent:** asked for by the player or reported by a write, e.g.
      `?hint=1`, `?feedback=1`, `?feedback=sent`, like today's `?flash=1`.
      Explicit params named after the state; they depend only on the request.
    - **Coupled to game state:** the name form, first stars, the celebration.
      Derived from the board (the moves are already in the URL) and the player.
      Never a param, so a URL can't contradict the game state.
  - One sub-state at a time is the state function's job: it picks one by a fixed
    order. The single `?dialog=` key goes.
  - Writes are the transitions: each answers 303 to the URL of the next state,
    from the request alone (alignment 7 holds).
  - Something that is really its own page gets a route, not a param.
  - Tests start in an independent sub-state by its param, and in a coupled one
    by a solved-board URL plus a seeded player; both are states other pages
    really produce.
  - Built per flow in step 4; URL changes are deliberate test differences in
    [parity.md](parity.md#deliberate-test-differences).
- **Alternatives:** keep `?dialog=` with `getDialog(url, player)`; one key
  holding the state (`?state=hint`); every sub-state explicit, coupled ones
  included, which lets a shared or reloaded URL claim a celebration the board
  doesn't support and pushes player state into redirects; sub-pages
  (`/puzzles/x/hint`), which the service worker would have to cache or map per
  sub-state, where a param lets it serve the cached page.
- **Why:** Kasper: "dialog is already a strained pattern. We should model after
  state machine, not ui. Which also goes for query param approach -> deprecate
  dialog key", then "we stick to params when it is a sub state of the current
  page", "?hint=1 is nice, go for it", and on explicit params for testing: "Some
  sub states are independent, some are tightly coupled to game state."

## 60. Store: entity Durable Objects with the puzzle as the record

- **Date:** 2026-11-29
- **Decision:** the store is several SQLite DOs, not one
  ([spike](spikes/entity-dos.md)).
  - **PuzzleDO** (one per puzzle slug, `weur`) is the record and the single
    commit point: solutions, path groups and first-finder claims, feedback,
    ratings. A solve is one transaction: insert (unique on the client-made id,
    `ON CONFLICT DO NOTHING`), claim the path, compute the solve's stars from
    this player's rows with the `game/` score functions, mark the row for the
    outbox, arm the alarm. It is the only object a write response waits for, so
    the 303 sets the score cookie from the result.
  - **PlayerDO** (one per player): profile, auth sessions, and a projection of
    the player's solves and best stars. **HighscoreDO** (one): the all-time
    ranking, a projection. **FeedbackDO** (one): game-level feedback with no
    puzzle, an inbox. **RegistryDO** (one): an append-only list of players,
    appended by the PlayerDO's outbox; backup finds players from it. The weekly
    high score is computed from that week's seven daily PuzzleDOs (not
    edge-cached, [entry 68](#68-shared-store-reads-arent-edge-cached)).
  - Projections are idempotent on the solution id and monotonic, fed by an
    outbox (a flag on the record row plus the alarm). The viewer's own solutions
    are read from the PuzzleDO, so reads after a write never lag.
  - The session cookie is signed and carries `{sessionId, playerId}`; the
    middleware reaches the PlayerDO by player id, where the session record lives
    (revocable). `oauth_state` and the PKCE verifier move to a short-lived
    signed httpOnly cookie, cleared on the callback; the per-`sub` auth object
    keeps only sub → player id. **Revised by
    [entry 61](#61-legacy-cookies-keep-every-player-at-the-switch):** the import
    also writes legacy-session auth objects (legacy session id → player id).
  - Fan-outs (a first name onto earlier solves, login merge) reach PuzzleDO rows
    and the HighscoreDO. The progress-cookie rebuild reads the PlayerDO
    projection and may lag by the drain.
  - The weekly high score is computed per request (7-object merge p50 60 / p95
    65 ms; not edge-cached,
    [entry 68](#68-shared-store-reads-arent-edge-cached)). A returning player's
    solve costs p50 72 / p95 97 ms against 43 for one DO, from arming the alarm
    on the write path.
  - The design is in [design.md](design.md#store).
- **Alternatives:**
  - **A, one DO:** one transaction, simplest operations, PITR rolls back
    everyone. Not chosen: one object holds everything, so it carries the whole
    storage ceiling and every restore, and players' own data can't live near
    them.
  - **B4, player-first:** fast commit near the player, but no response can know
    the path claim, so stars would be placeholders online.
  - **B1/B2, fan-out in the request:** an awaited fan-out is slow for new
    players; `waitUntil` isn't durable.
  - **C, D1 with read replicas:** writes stay single-primary, 10 GB cap, and
    replicas speed up reads, which are already fast enough uncached.
- **Why:** Kasper: "the right one for the goal of this app, not just the quick
  solution", "move DOs closer to the user where possible", "multiple DO should
  be fine with the eventual consistency approach we already have", "the 400ms
  budget is not an issue with eventual background consistency". Measured: a new
  player's first access ~76 ms with `newUniqueId()` against ~208 ms with a
  global name check; projection lag p50 211 / p95 570 ms; recovery after nine
  consecutive failures with no new solve. The cost, stated plainly: login merge
  and a new name onto earlier anonymous solves become outbox fan-outs, where one
  DO needs one UPDATE. Supersedes entries
  [2](#2-store-one-sqlite-durable-object) and
  [15](#15-do-placement-western-europe-no-replication).
- **Superseded in part by [84](#84-the-new-app-has-no-backup-of-its-own):**
  there is no backup.

## 61. Legacy cookies keep every player at the switch

- **Date:** 2026-11-30
- **Decision:** the new app honours the Deno app's two raw `user_id` and
  `auth_session` cookies, in the Deno app's order.
  - A valid session first: the signed new session cookie; else a legacy
    `auth_session`, vouched for by the signed `profile` cookie when
    `profile.sessionId` matches, else looked up in a legacy-session index the
    import writes (legacy session id → player id, beside the per-`sub` auth
    objects of entry 60). An index hit is confirmed against the session in that
    PlayerDO; a miss there is stale. A stale `auth_session` falls through and is
    cleared; it costs one auth-object read and writes nothing, once per stale
    cookie.
  - Only without a valid session, `user_id` is the player id (it equals the
    legacy id, so `idFromName(legacyId)` reaches the imported PlayerDO). On a
    logged-in second device it is a stale anonymous id and the session's player
    wins. Neither: a new player. The next response issues the signed session
    cookie.
  - A GET with a vouched `profile` and `progress` needs no store read. A legacy
    `user_id` without a valid `progress` cookie triggers the existing rebuild
    (one PlayerDO read); an id with no imported record finds nothing and gets an
    empty progress cookie, minting no store object.
  - Logout deletes the session in the PlayerDO and its index entry, and clears
    the session cookie, `user_id`, `auth_session`, `profile` and `progress`, as
    the Deno app does.
  - Until the rollback window closes, the legacy cookies are written only for
    players who arrived with them, so a switch back to the Deno app recognises
    everyone it knew. Players new to the new app never get them: a rollback
    can't carry their data. A player who logs in on the new app during the
    window gets no `auth_session` (the Deno app has no record of that session)
    and stays anonymous on that device after a rollback until they log in again;
    that is intended. After the window it stops writing them; reading stays
    until cleanup.
  - The import moves every non-bot `user` record, anonymous players with only a
    profile included.
  - The import has fully drained into the PlayerDO projections before DNS points
    at the Worker, and progress-cookie writes merge with the incoming cookie
    (best moves take the fewer, score kinds and rated puzzles are a union), so
    no streak is shortened at the switch.
  - Two checks guard it: unit fixtures of Deno-written `progress` and `profile`
    cookies, and a pre-switch cookie continuity check
    ([harness](harness.md#cookie-continuity-check)).
- **Alternatives:**
  - One re-login at the switch, and a new identity for anonymous players.
  - Importing only players with a solution or a login.
- **Why:** anonymous first is the point of the product: a player must never lose
  identity, login or streak to the move. Entry 23 said auth sessions are
  imported, but the new session cookie is a different cookie, so imported
  sessions were unreachable, and a new id makes the signed `progress` cookie
  rejected (streak 0). `next.skub.app` is a different host, so old cookies can
  never meet the new code before the switch. Revises entry
  [23](#23-schema-gaps-closed-auth-sessions-imported).
- **Revised by [100](#100-players-with-no-solve-and-no-login-are-not-moved):**
  players with only a profile are not moved.

## 62. The new app signs cookies with its own key

- **Date:** 2026-12-01
- **Decision:** the new app's production `COOKIE_SIGNING_KEY` is a fresh key,
  not the Deno app's; previews get another one. At the switch the Deno-signed
  `profile` and `progress` cookies fail verification and are rebuilt from the
  imported PlayerDO on each player's first request; a legacy `auth_session` is
  then resolved through the import's legacy-session index
  ([61](#61-legacy-cookies-keep-every-player-at-the-switch)).
- **Alternatives:**
  - The Deno app's key: Deno Deploy hides secrets after creation, so it can't be
    read back.
  - Rotating both apps to one new key: rebuilds every live player's cookies now,
    for no gain.
- **Why:** identity is the unsigned `user_id` and `auth_session`, and both apps
  already rebuild a signed cookie that fails verification, so a new key loses
  nothing. The cost is one store read per returning player, once, on the rebuild
  path rule 4 allows. The import must have drained into the PlayerDO projections
  first, as entry 61 already requires. Revises entry
  [18](#18-transition-nextskubapp-and-a-one-way-import)'s "same key", the
  design.md line and the switch runbook.
- **Note 2026-12-23:** the preview key is a Previews Base config secret in
  Cloudflare
  ([69](#69-deploy-config-lives-in-cloudflare-workers-builds-builds-previews)),
  still a separate key.

## 63. SQL access: typed helpers

- **Date:** 2026-12-02
- **Decision:** store code is plain SQL in small typed functions per object on
  the `exec(sql, ...params)` interface ([16](#16-sql-tests-a-few-scenarios)).
  Migrations are ordered SQL strings per object kind
  ([47](#47-schema-version-in-a-table)).
- **Alternatives:** Drizzle's durable-sqlite driver, with its bun-sqlite driver
  in tests.
- **Why:** the same code runs on a DO's `storage.sql` and on `bun:sqlite` with
  no driver swap, the SQL stays visible in review, and there is no dependency or
  second migration tool beside `schema_version`.

## 64. Width is the larger of runtime reach and code reach

- **Date:** 2026-12-02
- **Wide since:** not yet (`web/` is narrow).
- **Decision:** rule 13's width is the larger of two reaches:
  - Runtime reach: the pages whose tests the change can break: 0 for one page, 1
    for two or more, 2 when every test is selected. While `web/` is narrow it is
    capped at 1, since every test is only a few pages' tests. `web/` is narrow
    until Kasper calls it wide, and that date is added here. Kasper
    (2026-12-12): "width is not 2 until we have a wider application".
  - Code reach: how much code the diff touches. 0 is one place, 1 is a few
    places or a couple of layers, 2 is all over (most layers, or a repo-wide
    format or lint sweep).
- **Why:** a `full` file (`worker.ts`, `cloudflare.config.ts`, `pages/api/**`,
  the workflow) selects every test, which says little while there is one page.
  Kasper: "the width is just not great until we have more pages", and "a wide
  change could also be to reinstate a new lint format across all code,
  regardless of pages". A PR splits by goal, one unit that can be described on
  its own; where a goal can't fit the budget, the overrun is agreed rather than
  split into halves.

## 65. SQL-native shapes, not KV workarounds

- **Date:** 2026-12-03
- **Decision:** the store ports the Deno app's semantics, not the workarounds KV
  forced on it:
  - Stars are 0/1 columns plus a comparable `rank` (a strict order over the five
    reachable star sets); bests and totals are SQL (`ORDER BY rank`, upserts
    `WHERE excluded.rank > rank`, `SUM`). Bits exist only in the cookie.
  - No `path_group` aggregate: the path claim is decided in the solve
    transaction and stored on the solution row; counts are a query. A solve is
    one insert.
  - Logins live in one AuthDO directory (indexed tables), not one object per
    Auth0 `sub` and per legacy session. Revises entries
    [60](#60-store-entity-durable-objects-with-the-puzzle-as-the-record) and
    [61](#61-legacy-cookies-keep-every-player-at-the-switch) on where the index
    lives; the middleware's order is unchanged.
  - Plain SQL only (no views, window functions, generated columns or triggers)
    until they are checked on workerd.
- **Kept, on purpose:** projections, the registry and the outbox (entity DOs
  need them), the high score's totals table (read-heavy), the encoded moves
  string, and Deno's ranking tie order (parity).
- **Why:** Kasper: "I don't want us to carry kv centric approach into SQL by
  accident, if there are better ways in SQL." An audit sorted each pattern into
  KV-driven, DO-driven and contract-driven; only the KV-driven ones changed.

## 66. Without JS a named player saves from the celebration

- **Date:** 2026-12-07
- **Decision:** the celebration for a named player whose progress cookie lacks
  the star of the variant viewed (`solve`, or `flash` with `?variant=flash`) is
  a variant, not its own sub-state: a "Save solve" form (name, client id and
  moves as hidden fields, `?variant=flash` kept) takes the stars' place and
  posts to the solve POST. The stars appear after the redirect, and a reload
  celebrates as usual. Without JS a second, different path on an already-solved
  puzzle isn't saved; JS posts it on its own. The name form stays its own state
  ([58](#58-flows-stay-as-they-are-during-the-port)).
- **Alternatives:**
  - A separate save sub-state: a second dialog beside the celebration.
  - Always offer save without JS: a reload of a recorded solve offers it again.
  - Deno's always-name-form: asks a named player for a name they have.
- **Why:** Kasper chose "save until recorded", and then to fold it into the
  celebration. A recorded solve earns its variant's star (`flash` for Flash,
  `solve` otherwise), so a missing star means that variant isn't recorded.
- **Amended by [74](#74-stars-reward-the-harder-levels):** the save is offered
  on any solve not known to be recorded (`?saved=1` says it is), not by a
  missing star, so a reload without it offers the save again.

## 67. Levels replace Flash and skill, before the switch

- **Date:** 2026-12-19
- **Decision:** a deliberate break of
  [58](#58-flows-stay-as-they-are-during-the-port): once the port's flows are
  done, `web/` replaces Flash and the skill level with three levels (easy,
  medium, hard) picked before playing, and a hard mode that skips the picker.
  The level is `?level=` in the URL; a per-puzzle cookie stops a player from
  going up a level for 24 h. Each level earns 1–3 stars and has its own high
  score. The front-matter `difficulty` label is retired in `web/` too. Amends
  [26](#26-streak-and-skill-stay) (skill is retired) and
  [28](#28-the-flash-variant-lives-in-the-url) (`?level=` replaces
  `?variant=flash`; the cookie still only picks where the player is sent). The
  Deno app is unchanged. Details in [levels.md](levels.md).
- **Superseded in part by [89](#89-one-high-score-for-every-level):** the high
  score is one shared list.
- **Alternatives:** ship it after the switch; port Flash and skill only as they
  are.
- **Why:** Kasper wants difficulty to be a choice made up front rather than an
  escape hatch, and to "finally put the existing difficulty detected to bed".
  Flash and skill are ported first so the parity check stays real, then
  replaced.
- **Amended by [71](#71-the-picker-is-the-only-level-choice):** no lock cookie
  and no in-play level switch; the picker is the only level choice.
- **Superseded in part by [74](#74-stars-reward-the-harder-levels):** what each
  level earns.

## 68. Shared store reads aren't edge-cached

- **Date:** 2026-12-20
- **Decision:** the high score (all-time and weekly) and the solutions pages'
  path groups are read from the store on every request, with no Cache API.
  Supersedes the shared-read part of [14](#14-caching) and all of
  [22](#22-a-solve-invalidates-its-path-groups-in-its-colo): a solve is visible
  on the next read, and there is nothing to invalidate. Early Hints and prefetch
  stand. The high score is not an offline priority. Revisit if `/highscore` or
  solutions are measured slow on next.skub.app, or traffic grows.
- **Alternatives:** edge-cache them for 30–60 s with stale-while-revalidate
  ([#412](https://github.com/kasperstorgaard/skub/pull/412), closed).
- **Why:** at Skub's traffic, per-colo hits inside a 30–60 s TTL would be rare.
  The uncached 7-object weekly merge measured p50 60 / p95 65 ms. A cache adds a
  window where a player's own fresh solve is missing from the weekly list.
  Cloudflare doesn't promise the Cache API on `*.workers.dev`, so previews
  couldn't test it.

## 69. Deploy config lives in Cloudflare; Workers Builds builds previews

- **Date:** 2026-12-23
- **Decision:**
  - All deploy config for `web/` lives in Cloudflare. Plain vars (such as
    `AUTH0_DOMAIN` and `AUTH0_CLIENT_ID`) are Workers Builds build variables, a
    production set and a previews set. `web/cloudflare.config.ts` reads them
    from `process.env` at build time and deploys them as text bindings
    ([#467](https://github.com/kasperstorgaard/skub/pull/467)). Runtime secrets
    are Worker secrets for production and Previews Base config secrets for
    previews: the preview `COOKIE_SIGNING_KEY`
    ([62](#62-the-new-app-signs-cookies-with-its-own-key) still stands: a
    separate key), `E2E_SECRET`, and the dev `AUTH0_CLIENT_SECRET`. Production
    also has `RESEND_API_KEY` as a Worker secret and `SUBMISSIONS_EMAIL` as a
    production build variable; previews skip emails like dev and have no Resend
    key. GitHub keeps only what CI itself needs: `CLOUDFLARE_API_TOKEN` and
    `CLOUDFLARE_ACCOUNT_ID` for cleanup, and `E2E_SECRET`, which Playwright
    sends.
  - Previews are built by Workers Builds (Worker Previews, non-production branch
    builds), not by GitHub Actions. Its preview command deploys a fresh
    `<branch>-<short sha>` preview per push, plus the branch-named one for
    humans, as CI did, so e2e still starts on empty DOs with no reset endpoint.
    The Preview command is `bash scripts/preview-deploy.sh` (root directory
    `web`); it names the previews from `WORKERS_CI_BRANCH` and
    `WORKERS_CI_COMMIT_SHA` with `.github/scripts/preview-slug.sh`, and deploys
    the per-push one first, the branch-named one last. Nothing reads a secret at
    module load, since upload validation runs without them: the puzzle list
    reads only the app environment. CI waits for the "Workers Builds: skub"
    check run on the head SHA, derives the preview URL from the name, waits for
    it to answer, then runs e2e.
  - Builds builds every push of every branch, lower PRs of a stack, docs-only
    PRs and drafts included: no build watch paths. Per-push watch paths left PRs
    untested: a docs-only push on a PR that changes `web/` got no build, so CI
    saw no preview and skipped e2e, green on code it never ran. Now each commit
    has its own preview and e2e runs against exactly that one; a missing check
    run is a failure, and the wait is 10 minutes since Free runs one build at a
    time. Only PRs that change `web/` or the corpus wait on Builds, so deno-only
    and docs-only PRs never go red because of Cloudflare. CI cleans up the
    previews it waited for: each push preview is deleted once its e2e has run or
    been skipped (lower stack PRs don't run e2e), each branch preview when its
    PR closes. Each run's cleanup also deletes the previous push's preview.
    Builds doesn't delete previews, and Free caps Durable Object namespaces
    account-wide. What those miss (drafts, branches without a PR, PRs without
    `web/` changes, pushes where `web` failed) a sweep every 6 hours
    (`web-preview-sweep.yml`, also dispatchable with a wider `days`) deletes:
    preview names are deterministic, so it derives `<slug>-<sha7>` from every
    commit pushed in the last 3 days (live branches, recently closed PRs) and
    `<slug>` from each branch, and deletes all but open PRs' heads and branch
    previews. It never lists Cloudflare, skips main, and names no production
    resource.
  - Every main push now deploys production too, docs-only and deno-only ones
    included: a redeploy of the same code, accepted.
  - Accepted: every open PR keeps its branch preview, about 6 Durable Object
    namespaces each against the Free plan's account-wide cap, which bounds all
    open PRs whose previews exist at roughly 15, plus in-flight push previews.
    If stacks near that, delete lower PRs' branch previews early.
- **Alternatives:** GitHub as the single home for config, with production
  deployed from Actions.
- **Why:** production deploys through Workers Builds, and its config file owns
  the Worker's runtime vars, so vars set in the dashboard conflict with the
  deploy. Every production deploy failed from #424 to #467 for this reason.
  Keeping preview builds in the same place means one set of config. Kasper is
  fine with CI waiting for the deploy.
- **Supersedes in part:**
  [52](#52-reach-the-do-through-exports-previews-through-cf-previews)'s
  CI-deployed previews and secrets file.

## 70. A player sees the highest level solved

- **Date:** 2026-12-24
- **Decision:** a player sees one result per puzzle: the stars at the highest
  level they've solved it at, shown with that level. The store keeps per-level
  stars and path claims; the progress cookie and the pages carry only the top
  level, its moves and its stars. A solve at a higher level replaces the result,
  at the same level it keeps the fewer moves and the better solution's stars, at
  a lower level it changes nothing. Amends
  [67](#67-levels-replace-flash-and-skill-before-the-switch) (stars per level).
- **Alternatives:** a result per level in the cookie, at three times the
  encoding and a collapse at every page.
- **Why:** Kasper's product call: three results per puzzle made difficulty
  unclear; one result, its level and its stars, reads plainly. It also keeps the
  cookie at two bytes per puzzle and the pages as they are.
- **Amended 2026-12-25:** the level is stored but not shown, on the board or on
  cards, until a design works (levels.md, Non-goals).
- **Superseded in part by [74](#74-stars-reward-the-harder-levels):** a puzzle's
  best stars count, not the highest level's, with the moves of the solve that
  earned them.
- **Amended by [76](#76-the-level-is-a-rolling-preference):** the board names
  the level on a button that switches it. Cards still don't.

## 71. The picker is the only level choice

- **Date:** 2026-12-25
- **Decision:** no per-puzzle lock cookie and no level switch while playing. The
  picker dialog on the bare puzzle URL is the one place a player chooses a
  level; its Play is a plain GET to `?level=` (a POST since
  [72](#72-hard-mode-is-set-from-the-picker-and-the-profile)). A player who
  wants another level opens the puzzle again. Amends
  [67](#67-levels-replace-flash-and-skill-before-the-switch) (the lock cookie
  and the toolbar's level label).
- **Amended by [76](#76-the-level-is-a-rolling-preference):** the level is
  remembered, and a button on the puzzle page opens the picker again.
- **Alternatives:** a lock that stops a player from going up a level for 24 h,
  with a toolbar label reopening the picker.
- **Why:** Kasper's product call: simpler. The dialog up front is the one place
  difficulty is chosen; the lock and the in-play switch added a cookie, a
  redirect rule, a POST and a toolbar control for a rule that was only
  trust-based anyway.
- **Accepted cost:** climbing easy, then medium, then hard is the easiest way to
  a hard solve, since each lower level is the end of the same solution.
  Accepted: the lock never stopped it (a private window or another device resets
  a cookie), and scoring stays low-stakes. The celebration's Play again keeps
  its level and never offers the picker: after a solve the only switch is up,
  which would turn the accepted climb into a nudge.

## 72. Hard mode is set from the picker and the profile

- **Date:** 2026-12-25
- **Decision:** hard mode is switched in two places: a checkbox in the level
  picker, shown with Hard checked, and a switch on the profile page. The
  picker's form is a POST that writes the profile when the box is checked with
  Hard picked, then 303s to `?level=`. Amends
  [71](#71-the-picker-is-the-only-level-choice) (Play was a plain GET).
- **Amended by [76](#76-the-level-is-a-rolling-preference):** hard mode, its
  checkbox and its profile switch give way to the remembered level. The pick
  stays a POST.
- **Alternatives:** the profile page only, keeping the picker a GET.
- **Why:** Kasper's call: both.
- **Accepted cost:** the pick no longer works offline as a plain navigation; the
  service worker has to handle the POST.
- **Settled by [77](#77-offline-keeps-solves-and-hints):** picking a level needs
  a connection.

## 73. A logged-in device resyncs every 30 minutes

- **Date:** 2026-12-25
- **Decision:** when a logged-in device's `profile` cookie was last synced over
  30 minutes ago, the middleware reads the PlayerDO, rebuilds the profile and
  merges the stored progress into the `progress` cookie. Logged in means the
  profile has an email, and a missing `syncedAt` counts as due. If the read
  fails and both cookies are still valid, the page renders from them, nothing is
  written and the next request retries. Anonymous players never resync. The Deno
  app already resynced both, unrecorded.
- **Alternatives:** replace `progress` as the Deno app does. Its writes are
  synchronous; here a solve reaches the PlayerDO after the response, so a
  replace could drop one just made.
- **Why:** Kasper's call: keep the Deno behaviour.
- **Accepted cost:** one round trip to the PlayerDO (profile and progress) per
  logged-in device per 30 minutes, and changes from elsewhere can be that late.

## 74. Stars reward the harder levels

- **Date:** 2026-12-25
- **Decision:** stars depend on the level against the puzzle's top one and on
  how close the solve is to perfect: 1 to 3 at the top level, at most 2 on a
  medium below it, 1 on an easy below it. A puzzle's best stars count, whatever
  level earned them, and its result shows the moves of the solve that earned
  them (the fewer moves on equal stars: lead's call). Without JS a save is
  offered on any solve not known to be recorded (`?saved=1` says it is), as JS
  posts every solve and the server decides (lead's call). Pioneer is no longer a
  star but its own icon, earned on every level within 1 move of perfect by the
  first X players on a path by time (X is set by hand in a plain Cloudflare
  variable, starting at 1), judged once and worth 50 of its level's points. The
  high score is one list for every level
  ([89](#89-one-high-score-for-every-level)). Raising X can reopen a full path
  and never takes a pioneer away. High scores count Stars and Pioneer, and so do
  the profile and home stats, which add up the cards rather than the high
  score's one level per puzzle (lead's call). Ties break on most pioneers, then
  most stars. Past stars stay as earned, except that an old pioneer star becomes
  the icon. It is built before the switch, after the rolling-level stack
  ([#524](https://github.com/kasperstorgaard/skub/pull/524)). Supersedes the
  star parts of [67](#67-levels-replace-flash-and-skill-before-the-switch)
  (every level earns the same 1–3 stars) and amends
  [70](#70-a-player-sees-the-highest-level-solved) (the highest level's stars
  and moves), and [66](#66-without-js-a-named-player-saves-from-the-celebration)
  (when the save is offered). Details in [stars.md](stars.md).
- **Alternatives:** the same stars at every level; X counted from weekly active
  players (max(1, players / 100)).
- **Why:** an easy solve scored like a hard one. Kasper chose to adjust X by
  hand rather than count players. Pioneer was first for the top level only;
  Kasper opened it to every level (2026-12-29). New dailies are all hard, so
  medium and easy players could otherwise only earn it in the archive.

## 75. Pages load whole, with no client router

- **Date:** 2026-12-25
- **Decision:** `web/` doesn't adopt Astro's `ClientRouter`. Every navigation is
  a full page load. View transitions, if any, come later as CSS cross-document
  view transitions (`@view-transition { navigation: auto }`); their design is
  open. The offline overlay, which needed the router, is dropped: with no cached
  copy, the service worker serves offline Home when the request fails or is
  still pending after ~3 s, and its return dialog offers to take the player back
  once they're online. Amends [5](#5-framework-astro-7--preact-islands),
  [12](#12-offline-scope-cache-everything-released) and
  [35](#35-the-offline-overlay-opens-on-timeout-or-failure).
- **Alternatives:** `ClientRouter`. A paused port found its cost: `data-js` lost
  on swap, page scripts running only once, the board's inert-until-hydrated
  script, stale islands on popstate, the delayed solve landing pulling a player
  back, cross-origin login and logout GETs, hover prefetch hitting logout or
  reset, and 5.7 KB gz on the puzzle page.
- **Why:** full page loads are already fast: SSR takes 2–4 ms, the store is in
  Amsterdam, assets are cached, and moves already run in the browser through
  `replaceState` and a signal.
- **Amended 2026-12-26:** the return dialog is a link in offline Home's line on
  top ([34](#34-offline-home-instead-of-an-offline-page)).
- **Superseded in part by [80](#80-offline-is-a-dialog-not-a-home-page):** a
  dialog and its page stand in for offline Home.

## 76. The level is a rolling preference

- **Date:** 2026-12-25
- **Decision:** the level a player last picked is remembered as their intent,
  and the next puzzle opens at it. A puzzle that lacks it never changes it. The
  puzzle page has a button naming the player's level that opens the picker; the
  picker pops up by itself only while no level is remembered, with medium
  preselected, and never on the tutorial or onboarding puzzles. The picker
  offers all three levels on every puzzle, hints quietly which are the same
  board, and names the chosen one; such a pick plays that board and stores the
  solve at its level. Hard mode, its checkbox, profile switch and stored field
  go, with no migration: `web/` isn't live and the import doesn't carry it. The
  level is kept in the profile cookie and the PlayerDO. The button shows on
  every puzzle, solved boards included; the tutorial and onboarding ones name
  their own board (easy), and a link opened at another level names that board's
  level (the lead's default, not asked). Switching mid-puzzle happens in the
  picker, whose Continue is the confirmation, and starts the new board fresh.
  Build order: rolling level first, before the stars stack and the switch.
  Amends [70](#70-a-player-sees-the-highest-level-solved) (the board names a
  level), [71](#71-the-picker-is-the-only-level-choice) (no in-play control) and
  [72](#72-hard-mode-is-set-from-the-picker-and-the-profile) (hard mode). Plan
  in [levels.md](levels.md#a-rolling-level); open: a sketch for the button and
  the equal-levels hint.
- **Alternatives:** asking on every puzzle, with hard mode as the only lasting
  setting.
- **Why:** Kasper's product call: the next play should default to the level the
  player last chose, and one remembered level covers what hard mode did. Not
  disabling hard lets people think it is hard if they want to.
- **Accepted cost:** the level can now be switched from the board, so climbing
  easy, medium, hard takes a tap rather than reopening the puzzle. The climb was
  already accepted in 71. A "Hard" pick on a medium board is stored and listed
  as medium, with no merged display: Kasper's call that players rarely notice
  the two are equal on a day.
- **Amended by [101](#101-the-picker-says-what-each-level-asks):** a level the
  puzzle lacks is greyed and can't be picked.
- **Amended by [102](#102-a-board-is-called-by-its-own-level):** the button
  names the board's own level.
- **Amended by [103](#103-a-level-is-remembered-only-when-asked):** a pick is
  remembered only when the player ticks "Remember my choice".

## 77. Offline keeps solves and hints

- **Date:** 2026-12-26
- **Decision:** the only writes that work offline are solves, with the player's
  name, and hints. The tutorial, the level choice, ratings, feedback, the
  profile and the editor need a connection, and opening an uncached page offline
  lands on offline Home, with no extra text about login. The tutorial isn't
  cached. A new player's unsolved onboarding puzzles take the first places in
  the day's set. Offline Home gets a plain list of the puzzles on the device.
  The page's `submitForm()` queues, times out and sends the writes; the service
  worker handles none, so there is no 202 and no Background Sync. Queued solves
  are sent before a login or logout, so they stay with their player. Amends
  [11](#11-outbox-a-queue-of-requests-in-indexeddb) and
  [32](#32-offline-writes-answer-202-and-stay-in-place) (who queues and sends),
  [34](#34-offline-home-instead-of-an-offline-page) (the list) and
  [55](#55-offline-caches-a-set-per-visit-capped-at-50) (the tutorial and
  onboarding puzzles).
- **Alternatives:** queueing the tutorial and the level choice too; the service
  worker queueing and replaying, or the page replaying through it: either way it
  makes the request, so cookies depend on it.
- **Why:** Kasper's call on the scope. Home links only a few puzzles, so without
  a list most cached ones are out of reach. Whether Safari keeps a cookie from a
  service worker's replay is unknown and can't be tested on a device now, while
  a page's own request is how every online solve already works (lead's call).
- **Accepted cost:** with no page open, a queued solve waits for the next visit.
- **Amended by [78](#78-the-device-keeps-puzzles-not-their-pages):** offline
  Home's list is a short one of unsolved puzzles.
- **Superseded in part by [80](#80-offline-is-a-dialog-not-a-home-page):** an
  uncached page opened offline gets the dialog, not offline Home.

## 78. The device keeps puzzles, not their pages

- **Date:** 2026-12-26
- **Decision:** offline, the device keeps a small file per puzzle, fetched once
  and kept across deploys, and one offline puzzle page that answers any saved
  puzzle's URL, stored and refreshed as offline Home is. The browser draws the
  board from the file and the address. The day's set is saved first; the other
  released puzzles trickle in later, about 15 a minute while a page is open,
  unsolved first. Supersedes
  [55](#55-offline-caches-a-set-per-visit-capped-at-50)'s pages per visit and
  cap of 50. Offline Home's list ([77](#77-offline-keeps-solves-and-hints))
  becomes a short one of unsolved puzzles.
- **Alternatives:** whole puzzle pages: they carry the player's name, theme and
  results and link one build's files, so a deploy, theme, name or first solve
  makes them stale. One file with all puzzles: a puzzle is added daily, so it
  would be downloaded again every day.
- **Why:** Kasper: puzzle files are tiny (all of them 25 KB gz), and a cache of
  them must survive deploys.
- **Accepted cost:** offline, the browser renders the board, title and back
  link, not the server.
- **Amended** (2026-12-26, Kasper): offline Home has no list. "Play next" is the
  one way on, from everything on the device, solved puzzles once nothing else is
  left, and a line says how many are there and how many are solved. Lars and
  Lone are for right after the tutorial, online too: never once another puzzle
  is solved.
- **Superseded in part by [80](#80-offline-is-a-dialog-not-a-home-page):** the
  way on and the line are in the dialog.

## 79. The service worker loads the next page ahead

- **Date:** 2026-12-26
- **Decision:** a hovered or touched link is announced to the service worker,
  which fetches its page and answers the navigation with it. It is kept in
  memory only, for 5 s, and dropped by any write. Settles the mechanism left
  open in [14](#14-caching).
- **Alternatives:** Speculation Rules: nothing on iPhones, as WebKit turned them
  off in April 2026 over regressions, and Chrome only sends them through a
  service worker since about version 138. Astro prefetch: needs cacheable pages,
  and ours carry the player's stats and cookies. Loading every link in view:
  more requests, and more pages gone stale.
- **Why:** measured on the preview, tap to first paint (median of 7): 168 → 73
  ms at 80 ms extra round trip, 293 → 193 ms at 200 ms, and about 55 ms at
  either when the link was hovered first (lead's call).
- **Accepted cost:** the first page of a first visit has no worker yet. A
  hovered link that isn't followed costs a request, and one that is followed is
  rendered twice, as navigation preload still goes out: whichever answer is
  first is used. A page loaded ahead while a solve is still being sent can miss
  it. If it also resyncs the progress cookie, the solve can be missing on the
  device until the next resync, 30 minutes later; the store has it.

## 80. Offline is a dialog, not a Home page

- **Date:** 2026-12-27
- **Decision:** offline Home goes. A link that needs a connection opens a dialog
  over the page: the player is offline, how many puzzles are on the device and
  solved, "Play a puzzle" for one at random, and "Close". A nearly empty
  `/offline` page shows the same dialog when the app is opened offline, a page
  fails or hangs, or a form can't be sent. No "Wait" and no shuffle. Supersedes
  [34](#34-offline-home-instead-of-an-offline-page) and the offline Home in
  [77](#77-offline-keeps-solves-and-hints) and
  [78](#78-the-device-keeps-puzzles-not-their-pages).
- **Alternatives:** keeping offline Home, with its second card, shuffle button
  and dimmed links.
- **Why:** Kasper's call: the player decides what to do where they are, to wait
  or to play a puzzle they have.
- **Accepted cost:** until the next change greys them out, links look usable
  offline and only say otherwise when tapped.
- **Amended by [81](#81-every-page-shows-that-its-offline):** what needs a
  connection is greyed.

## 81. Every page shows that it's offline

- **Date:** 2026-12-27
- **Decision:** offline, the header's trophy and profile icons give way to an
  "Offline" button that opens the offline dialog, and what needs a connection is
  greyed: links to pages the device can't open and buttons that post forms. They
  still take a tap, which opens the dialog. Server-rendered and switched by CSS
  on `<html data-offline>`, which the lazily loaded guard sets.
- **Alternatives:** disabling them (`aria-disabled`, no `href`): a tap would say
  nothing.
- **Why:** Kasper's call: every page shows the state, not only a tap that fails.
- **Accepted cost:** the offline puzzle page shows nothing while the browser
  wrongly thinks it is online.
- **Amended by [82](#82-home-opens-offline):** Home is kept too.

## 82. Home opens offline

- **Date:** 2026-12-27
- **Decision:** the worker keeps a copy of Home, refreshed as its other pages
  are, and serves it when `/` can't be reached. It shows Home as last stored, in
  the offline state, and loads the real Home once online. Every other page still
  gets `/offline` or the offline puzzle page. It is stored under `/?offline`, so
  the server marks the copy and the worker doesn't rewrite any HTML.
- **Alternatives:** `/offline` for Home too
  ([80](#80-offline-is-a-dialog-not-a-home-page)); Home with cards drawn in the
  browser from what the device holds, as offline Home had.
- **Why:** Kasper: the app should still open on Home offline, partly working.
- **Accepted cost:** the copy can be a day old, so "Daily puzzle" may be an
  earlier day's, and a card for a puzzle that isn't kept is greyed.

## 83. No page is prerendered

- **Date:** 2026-12-27
- **Decision:** every page is rendered on demand, the cookie policy and the
  error pages too. Supersedes the prerendering in [14](#14-caching).
- **Alternatives:** prerendering the few pages that are nearly static.
- **Why:** a prerendered page skips the middleware, which offline needs: it
  marks the page with its build (`x-build`), picks the day's puzzles to save,
  and reads the player that the theme and the stored pages show. The banner
  needs the request's consent cookie. There is little to gain, as warm SSR is
  2–4 ms and the next page loads ahead
  ([79](#79-the-service-worker-loads-the-next-page-ahead)).

## 84. The new app has no backup of its own

- **Date:** 2026-12-28
- **Decision:** recovery is Cloudflare's own: each SQLite object can go back to
  any point in the last 30 days. No backup cron and no backup files. Supersedes
  the backup in
  [60](#60-store-entity-durable-objects-with-the-puzzle-as-the-record).
- **Alternatives:** an hourly file in Google Cloud Storage or R2
  ([#561](https://github.com/kasperstorgaard/skub/pull/561), closed).
- **Why:** Kasper's call: no second backup when the platform has one built in.
- **Accepted cost:** it doesn't cover losing the objects themselves, as when the
  Worker or the account is deleted. It has no button either: it is called from
  inside each object.

## 85. The import is run by hand

- **Date:** 2026-12-28
- **Decision:** a script sends the Deno app's backup file to the new app, about
  once a day while Kasper tests and once more at the switch. No import cron.
  Supersedes the cron in [18](#18-transition-nextskubapp-and-a-one-way-import)
  and [54](#54-a-month-long-port-puzzles-and-bug-fixes-only).
- **Alternatives:** an hourly Cron Trigger that reads the file from Google Cloud
  Storage.
- **Why:** the switch needs a run by hand anyway. The cron would add a Google
  key to the Worker and code that is thrown away, only to keep the test site at
  most an hour behind.
- **Accepted cost:** `next.skub.app` is up to a day behind.

## 86. A board shows your best at its own level

- **Date:** 2026-12-29
- **Decision:** the progress cookie keeps the best moves at every level solved,
  and a board shows the one at its level. Amends
  [70](#70-a-player-sees-the-highest-level-solved) for the board's best only,
  and leaves stars, listings and what counts as solved unchanged. Levels that
  share a board share its best, as a solve is stored at the board's level. The
  cookie's version is bumped, so each device rebuilds once from the store. The
  level and the moves are one button beside the puzzle's name: the level, then
  your best at it until you move, then the count. The puzzle's shortest isn't
  shown there, and a solution's page shows its moves alone. The picker shows the
  levels alone. It offers all three on every puzzle and, amending
  [76](#76-the-level-is-a-rolling-preference), says nothing about the ones that
  share a board on an older puzzle: they play the same board.
- **Alternatives:** showing the top level's best on every board, which compares
  a shorter board with a longer one; a score beside the name and a level control
  of its own.
- **Why:** a best only means something against the board being played. One
  button keeps the level, and the way to change it, next to the number it
  explains.
- **Amended by [101](#101-the-picker-says-what-each-level-asks):** the picker
  has a line for the picked level, and greys a level the puzzle lacks.

## 87. Solutions name the levels that share a board

- **Date:** 2026-12-29
- **Decision:** the solutions tabs are one per board, naming every level that
  plays it: "Medium + Hard" on a 7-8 move puzzle, "All", a lone tab, on a puzzle
  with one board. The picker and the board's button still offer and name the
  levels separately: they name the level you picked when it plays the board, and
  the board's level otherwise. What a solve is stored as doesn't change: the
  board's level, as do claims, scoring and the high score.
- **Alternatives:** three tabs on every puzzle, listing a shared board twice;
  only the board's own level, which leaves a player who picked Hard with no Hard
  to look for.
- **Why:** someone who picked Hard should find their solve under Hard, and no
  list should show twice.
- **Amended by [101](#101-the-picker-says-what-each-level-asks):** the picker
  greys a level the puzzle lacks, so it can't be picked there.
- **Amended by [102](#102-a-board-is-called-by-its-own-level):** a tab and the
  button name the board's own level.

## 88. Easy is always two moves shorter than medium

- **Date:** 2026-12-29
- **Decision:** easy leaves `min(6, medium's moves left - 2)` moves: 5 on a 7-
  or 9-move puzzle, 6 on an 8-move one or from 10 up. The stored `easyStart`s
  were extended by one move of the same solution.
- **Alternatives:** easy always leaving 6.
- **Why:** on a 7- or 9-move puzzle medium leaves 7, so easy was only one move
  shorter.
- **Accepted cost:** solves already stored at easy on those puzzles start from
  the old, shorter start: the list counts them one move short and their replays
  may not play. Only test solves exist.

## 89. One high score for every level

- **Date:** 2026-12-29
- **Decision:** everyone is on the same high score, weekly and all-time,
  whatever level they play. A puzzle counts once per player, at the level that
  gives them the most points, so solving it at three levels never adds up. With
  the stars of [74](#74-stars-reward-the-harder-levels) that is at most 200
  points a puzzle at its top level, 150 on a medium below it and 100 on an easy
  below it. It replaces the high score per level of
  [67](#67-levels-replace-flash-and-skill-before-the-switch) and
  [levels.md](levels.md). Details in [stars.md](stars.md).
- **Alternatives:** a list per level, as built, where a player collects points
  on all three; one list where the levels add up.
- **Why:** Kasper finds it logical that hard gives more points. One list also
  settles where a solve counts when two levels share a board
  ([87](#87-solutions-name-the-levels-that-share-a-board)).
- **Accepted cost:** easy and medium players have no list of their own to top.

## 90. A hint searches longer on phones

- **Date:** 2026-12-29
- **Decision:** a hint's search gets 2M states on phones (was 500k), 3M on
  desktop, and 5 s on both (was 1.5 s). The editor keeps its limits. Revises
  [entry 42](#42-the-solver-stays-typescript-with-device-sized-budgets).
- **Alternatives:** 3M on phones (finds 36 more of 501 failed positions, peaks
  near 170 MB); telling a player off the optimal path to undo.
- **Why:** Kasper asked for a longer search over the undo copy. Of the 501
  positions one wrong move in that 500k states missed, 2M finds 395 and peaks
  near 100 MB.

## 91. "Solved!" shows the solve just made

- **Date:** 2026-12-29
- **Decision:** the "Solved!" dialog, and the name form before it, show the
  stars of the solve just made, worked out from the URL's level and moves: the
  same with and without JS, offline, after a reload and before a save. Pioneer
  is not one of them: it has its own icon beside them, shown where the landing
  after a save says so (`?pioneer=1`). It is cosmetic, so a typed URL may lie. A
  repeat of a path under a new solve earns nothing new and shows no pioneer.
  Cards, the board button and the profile keep the puzzle's best.
- **Alternatives:** the puzzle's best stars, from the progress cookie.
- **Why:** Kasper: the dialog is about what you just did, and being first is a
  pioneer thing, not a stars thing.

## 92. Flash can't be played

- **Date:** 2026-12-29
- **Decision:** `web/` has no Flash play: nothing plays, hints or saves under
  `?variant=flash`, and a POST that carries it is handled as if it didn't.
  History stays: stored Flash solves, their star, their replay, the redirects
  from old Flash links, and `flashStart` on puzzles. Amends
  [28](#28-the-flash-variant-lives-in-the-url). Superseded in part by
  [93](#93-an-old-flash-solve-is-one-ordinary-star): their star, and by
  [95](#95-flash-goes-entirely): stored Flash solves, their list and replay.
- **Alternatives:** keeping the play path for a hand-made or stale POST.
- **Why:** Kasper: "Flash is dead". Levels replaced it
  ([67](#67-levels-replace-flash-and-skill-before-the-switch)) and nothing
  reached the play path.

## 93. An old Flash solve is one ordinary star

- **Date:** 2026-12-29
- **Decision:** An old Flash solve shows and counts as an ordinary one-star
  solve: no pearl star, no Flash label, no count of its own. A player's points
  stay: a Flash star was worth 50, as a solve is, and a full solve still
  replaces it. The Deno backup import and its continuity check read a Flash
  solve the same way. The stored `flash` columns stay and keep meaning "played
  from the Flash start", so those moves stay out of bests and path claims.
  Supersedes the "their star" part of [92](#92-flash-cant-be-played). Superseded
  in part by [95](#95-flash-goes-entirely): the import mapping and the stored
  `flash` columns.
- **Alternatives:** keeping the pearl star as history; migrating the stored rows
  to solve stars.
- **Why:** Kasper: "flash stars should die, I have seen basically 0 adoption".

## 94. Tracing is Cloudflare's built-in Workers tracing

- **Date:** 2026-12-29
- **Decision:** `web/` turns on Cloudflare's built-in Workers tracing
  (`observability.traces`, default sampling) and reads traces in the Cloudflare
  dashboard. There is no external backend and no `@opentelemetry/api`. Seven-day
  retention is accepted. A custom span, if ever needed, uses `tracing` from
  `cloudflare:workers`.
- **Alternatives:** OTLP export to an external backend, never chosen.
- **Why:** Kasper: Cloudflare has tracing built in. Handler, fetch, binding and
  Durable Object calls get spans with no code.

## 95. Flash goes entirely

- **Date:** 2026-12-29
- **Decision:** `web/` keeps no Flash concept. Old Flash solves are not carried
  in: the Deno backup import and its continuity check leave them out on both
  sides, and so do the old app's stored Flash scores. A player loses 50 points
  for each puzzle they only ever solved in Flash; a puzzle solved both ways is
  unaffected, as the full solve already replaced the Flash one. The rest lands
  as a sequence of PRs: the solutions pages' Flash list, tab and replay; Flash
  starts at promotion and every read of `flashStart`; the stored `flash`
  columns. The stores no longer hold Flash: each store's last migration (#663,
  #664, #666) deleted its Flash rows and dropped the column, so a test
  deployment lost its Flash solves. A Flash solve delivered to the high score
  since the stars change stays one ordinary star there until the final import
  rebuilds it. Old Flash links get no redirect of their own: an unknown
  `variant` is ignored. The parser ignores a `flashStart` in a puzzle file and
  the formatter never writes one. Supersedes the kept history in
  [92](#92-flash-cant-be-played) (stored Flash solves, their list and replay)
  and the import mapping in [93](#93-an-old-flash-solve-is-one-ordinary-star).
- **Alternatives:** keeping each Flash solve as one ordinary star.
- **Why:** Kasper: "Existing flash solves can go, it is an acceptable loss." and
  "Flash goes entirely."

## 96. A level below the top gives one star fewer

- **Date:** 2026-12-30
- **Decision:** the star cap follows the distance from the puzzle's top level,
  not the level's name: 3 at the top, 2 at most one level below it (perfect is
  2, otherwise 1), 1 two below. On a medium-top puzzle (7–8 moves) easy now
  gives 2 for a perfect solve, where it gave 1. Hard-top puzzles, top-level
  scoring and pioneer are unchanged, and stars already stored stay as earned.
  Amends the star table in [74](#74-stars-reward-the-harder-levels).
- **Alternatives:** the cap by the level's name (medium 2, easy 1).
- **Why:** Kasper: "Star cap is by top level, completing perfect with Pathfinder
  on a min 8 max gives 3 stars and pathfinder. Easy on the same gives 2."

## 97. `next.skub.app` is a switch-day rehearsal, not a test environment

- **Date:** 2026-12-30
- **Decision:** testing before the switch happens on `skub.skub.workers.dev`,
  the production Worker's own address, with the imported data. `next.skub.app`
  is attached as a custom domain only on the day of the switch, briefly, to
  rehearse it (certificate, routing, login, Early Hints and other zone settings,
  performance on the real zone), then detached. Supersedes the `next.skub.app`
  test site in [18](#18-transition-nextskubapp-and-a-one-way-import); the
  one-way import stays.
- **Alternatives:** `next.skub.app` as the test site for the whole period, as
  planned. It was never attached.
- **Why:** Kasper: "I will use the current for testing, then the subdomain on
  the day of the switch for a short rehearsal".

## 98. Pathfinder is raced once per region

- **Date:** 2026-12-30
- **Decision:** there are three regions, by UTC offset: the Americas (below
  UTC−2), Europe and Africa (UTC−2 to UTC+4) and Asia and Oceania (above UTC+4).
  The offset is the zone's at a fixed January date, so daylight saving never
  moves it. The region is the solve request's (`request.cf.timezone`), stored on
  the solve and nowhere on the player; an offline solve gets the region it is
  sent from. A path's claim counts the claims of the same region and those with
  none, so a claim from before regions closes the path for every region. A solve
  with no region counts every claim. `PIONEER_PATH_LIMIT` is per region. Points
  are unchanged. Beside the derived region, each solve stores the country and
  time zone Cloudflare reported for its request, so the regions can be redefined
  later, down to country, without losing past solves. No city, subdivision,
  coordinates or IP address is kept; the time zone can place a player within
  part of a large country. Amends "the first X players on a path" in
  [74](#74-stars-reward-the-harder-levels).
- **Alternatives:** one race for the world.
- **Why:** a puzzle is released at midnight UTC, so one race goes to whoever is
  awake then, and Europe and Africa sleep through it.

## 99. The solutions page names a Pathfinder's region

- **Date:** 2026-12-30
- **Decision:** on the solutions page a Pathfinder shows a word for the region
  stored on its solve beside the mark, the viewer's own line included: West (the
  Americas), Central (Europe, the Middle East and Africa) or East (Asia and the
  Pacific), spelled out on hover. A solve with none shows the mark alone.
  Nowhere else is the region shown; the mark, its label and the stats line are
  unchanged. On the solutions list a row reads name, stars, mark, region word;
  everywhere else the mark stays left of the stars. Follows
  [98](#98-pathfinder-is-raced-once-per-region).
- **Alternatives:** a globe of the region, as the mark or beside it; the full
  region names; the codes AMER, EMEA and APAC.
- **Why:** a path can have a Pathfinder in each region, and the list is where
  they sit side by side. Kasper chose words over an icon, and short ones: the
  full names are too long.

## 100. Players with no solve and no login are not moved

- **Date:** 2027-01-01
- **Decision:** the import moves the players in the Deno app's backup: everyone
  who has solved a puzzle or logged in. A player who has done neither is not
  moved. Their `user_id` cookie is still honoured
  ([61](#61-legacy-cookies-keep-every-player-at-the-switch)), so they keep their
  identity, and start on the new app without a name, theme, puzzle draft or
  finished tutorial from the old one, so the tutorial card shows again. Feedback
  they sent is in the backup and still moves. Revises "anonymous players with
  only a profile included" in 61.
- **Alternatives:** reading the `user` records once before the switch, to move
  them too.
- **Why:** Kasper: "don't port players with no solves and no logins". They are
  not in the backup, which is built from solutions and logins so that the ~1M
  bot `user` records are never scanned.

## 101. The picker says what each level asks

- **Date:** 2027-01-01
- **Decision:** below the level selector, one line for the picked level shows
  the moves to expect (5–6, 7–8, 9+) and the most stars a solve at that level
  can earn on the puzzle. A level the puzzle lacks is greyed and can't be
  picked; where it would be preselected, the puzzle's top level is instead, and
  picking that one doesn't lower the remembered level. The tutorial and the
  onboarding puzzles show no line and keep all three: the pick doesn't change
  their board. Amends [76](#76-the-level-is-a-rolling-preference), where the
  picker offered all three on every puzzle, and
  [86](#86-a-board-shows-your-best-at-its-own-level), where it showed the levels
  alone and said nothing about the ones that share a board.
- **Alternatives:** the level's own moves on every puzzle, which is false on a
  capped one; all three open, with the line saying the puzzle has no such level.
- **Why:** Kasper: "can we add a mini level picker explainer? like how many
  moves to expect, max stars?" A solve at a level the puzzle lacks is stored and
  listed at the board's own level, so it isn't offered: "there is no hard puzzle
  today. max difficulty today is medium", and "we go back to greying out
  unavailable".

## 102. A board is called by its own level

- **Date:** 2027-01-01
- **Decision:** the level button and the solutions tabs name the board's own
  level, with no mark and no footnote. A Hard player on a puzzle that tops out
  at medium reads "Medium", and a lone board's tab takes its level's name.
  Amends [76](#76-the-level-is-a-rolling-preference), where the button named the
  chosen level, and [87](#87-solutions-name-the-levels-that-share-a-board),
  where the tabs read "Medium + Hard" and "All".
- **Alternatives:** an asterisk on the name, with a hover text and a footnote
  under the tabs (tried and dropped); a "Medium / Hard" label.
- **Why:** a solve is stored and listed at the board's own level, so the button
  and the tab say the same as the list. Kasper asked "how to explain it properly
  and not risk confusion on solution page", and on the mark: "I think the
  asterisk dies btw".

## 103. A level is remembered only when asked

- **Date:** 2027-01-01
- **Decision:** the picker has a checkbox, "Remember my choice", unticked until
  a level is remembered. Ticked, Play remembers the pick; unticked, it remembers
  nothing and clears a remembered level. While none is remembered, the picker
  opens on every bare puzzle URL, onboarding puzzles and the offline page aside.
  The tutorial's picker has the box too; offline, where Play remembers nothing,
  it is hidden. Amends [76](#76-the-level-is-a-rolling-preference), where every
  pick was remembered.
- **Alternatives:** remembering every pick, as before; a box ticked by default,
  which remembers the first pick for nearly everyone; the wording "Don't ask
  again" (Kasper: "This is a feature, not an annoying popup").
- **Why:** the first pick used to become the player's level silently. Kasper:
  "wondering if we should have the difficulty dialog always open until people
  commit to a difficulty? with a checkbox of, save my choice (or better
  wording)", and "we can have people make the semi permanent choice freely".

## 104. The authoring tool computes no score

- **Date:** 2027-01-02
- **Decision:** computed scores, metrics, calibration and trait tags are dropped
  from the authoring tool. Hand marks stay: solution tags, board reason tags,
  the rating and the note. A candidate stores its solutions' moves, and the page
  lists all of them lettered a, b, c.
- **Alternatives:** keeping the stored scores in the files (2 MB nobody reads).
- **Why:** Kasper: "The scoring is an utter failure. I just want the solutions
  named a,b,c etc. the scoring gone, the auto tagging too. Only the boring
  interesting etc and the pretty, scoring and rating kept".

## 105. Writes are not retried

- **Date:** 2027-01-02
- **Decision:** a write that fails when a store's object restarts under it is
  not tried again by the server. Page-render reads stay retried once
  (`readWithRetry`).
- **Alternatives:** retrying every write, which can apply one twice, since a
  retryable error doesn't promise the call didn't run; retrying only writes that
  carry a client-made id (a queued solve), left until write failures show in the
  logs.
- **Why:** the one failure seen was a read, as a new version went live. A solve
  sent by the page already takes effect once however often it is sent (the
  client-made id and a unique index), while feedback would be stored and mailed
  twice. Kasper: "Let's not retry writes".

## 106. A puzzle's board grows into its page

- **Date:** 2027-01-02
- **Decision:** clicking a puzzle card grows its board into the puzzle page's
  board, as a CSS cross-document view transition
  ([75](#75-pages-load-whole-with-no-client-router)). Only the board moves; the
  rest of the page swaps at once. The level picker shows once the board has
  landed. The board never shrinks back: leaving a puzzle is a plain swap. Built
  before the switch, at Kasper's ask
  ([58](#58-flows-stay-as-they-are-during-the-port)).
- **Alternatives:** growing only when a level is remembered, so a first click
  lands on the picker with no transition (Kasper: "a bit of a funky
  requirement"); shrinking the board into its card on the way back (Kasper: "it
  is akward").
- **Why:** a card and its page show the same board, and the step between them
  was a hard cut. Kasper: "Could we transition then pop picker?".
