# Rollout

How we get from the Deno app onto the [north star](design.md), touching
production only for the repo split and the switch. The switch ends the port, not
the work toward the north star. Tooling for each step is in
[harness.md](harness.md); flow-by-flow progress is in [parity.md](parity.md).

## Why we're moving

- Deno joined Cloudflare (announced 2026-10-09). Deno Deploy shuts down around
  April 2027. The Deno runtime gets bug and security fixes until about October
  2027 (Deno 2.9 LTS), then development ends.
- Fresh has had no statement from anyone since the deal. Kasper: "it will not
  get maintained." We treat it as dead.
- There is no official migration path: no Deno KV shim, no data tool, no Fresh
  adapter.

So Skub needs a new runtime, host, store, framework and toolchain. The hard
deadline is Deno Deploy's shutdown. The port is planned at about a month, with
the Deno app shipping only puzzles and bug fixes meanwhile.

## Principles for the stack

1. **Performance, server and client.** Fast first byte, small pages, little JS.
2. **Server first.** Pages render on the server from the request. The client
   only enhances.
3. **Simple at a glance.** The shape of the app is obvious from the outside.
   Complexity under the hood is fine.
4. **Bold.** It's a side project. Rewrite cost with agents on a small project
   doesn't matter. Kasper: "You misunderstand how bold I am."

Half joking, but the yardstick: "We want all the perf and all the offline and
all the simplicity and all the server side." The tech that gives the most of
these natively wins.

## Shape: a parallel build

- The new app is built beside the Deno app, in the same repo: `web/` beside
  `deno/`. The Deno app keeps shipping to players; apart from the move into
  `deno/` it is untouched.
- No shared code, so nothing runs on two runtimes. No Fresh-on-workerd bridge,
  no dual-runtime shims, no throwaway adapters.
- **The e2e suite is the parity check.** It asserts what players see. Each app
  has its own copy of the suite, kept in step by the parity rule (see
  [decisions.md](decisions.md#53-e2e-suites-are-duplicated-per-app)).
- The new app is tested on `skub.skub.workers.dev`, its production Worker's own
  address, with near-live data from a one-way import.
- The switch was planned as a DNS change, made when the new app is bug-free. It
  was made as a Worker route ([step 7](#7-switch)).
- `next.skub.app` is only a short rehearsal on the day of the switch.

## Repo shape

A temporary monorepo with no shared code (see
[decisions.md](decisions.md#50-temporary-monorepo-no-shared-code)):

```text
.github/workflows/   one set of workflows, path-filtered per app
.claude/skills/  docs/  specs/
CLAUDE.md  spec.md  TODO.md  README.md  LICENSE  paseo.json
.gitignore  .claudeignore  .mcp.json  .worktreeinclude  .vscode/
ricochet.code-workspace  skills-lock.json
deno/              today's tree, moved one level down unchanged
  CLAUDE.md        the Deno app's half of today's CLAUDE.md
  static/puzzles/  the puzzle corpus, until cleanup
  candidates/
  e2e/             the Deno app's e2e suite, as today
web/               the new app, Bun only
  CLAUDE.md
  package.json  bun.lock  tsconfig.json  (Oxlint config)
  e2e/             its own copy of the suite, on @playwright/test
  cloudflare.config.ts  astro.config.ts
  src/
    worker.ts  pages/  layouts/  islands/  components/  client/
    game/  lib/  server/  db/
```

- **Each app owns its whole toolchain.** No root `package.json`, no root
  `deno.json`. The root keeps only repo-wide files: docs, workflows, skills,
  editor and agent config.
- **CLAUDE.md splits.** The root keeps the repo-wide parts (branches and PRs,
  planning, skill triggers). Commands, layout, core types, puzzles and tech
  notes move to `deno/CLAUDE.md`. `web/CLAUDE.md` grows with the new app.
- **No shared code.** The new app copies what it needs from the Deno app once
  and then owns it. Nothing imports across `deno/` and `web/`. Drift is handled
  by a rule (see
  [features during the transition](#features-during-the-transition)), not a diff
  check: the copies differ on purpose.
- **Only data has one copy until cleanup:**
  - The puzzle corpus (`static/puzzles/`) and `candidates/` stay in `deno/`. The
    Deno app reads them from disk at runtime, and Deno Deploy most likely
    uploads only the app directory. The new app bundles puzzles at build time
    from `../deno/static/puzzles`; its dev-only authoring tool reads and writes
    them there.
- **The e2e suite is duplicated per app.** `deno/` keeps `e2e/` and the
  `routes/**/_e2e/` page objects, run against the Deno app's branch URL. `web/`
  has its own copy on `@playwright/test`, run against the new app's preview.
  Ported tests are copied as they are; an assertion changes only for deliberate
  differences, recorded in [parity.md](parity.md#deliberate-test-differences).
- **CI:** one set of workflows at the root, with path filters: Deno jobs (with
  the Deno suite) for `deno/**`, Bun jobs (Oxlint, Oxfmt, `tsc`, `bun test`,
  build, the web suite against the Workers Builds preview; the job lands in step
  0.5, the build, preview and suite in step 2) for `web/**` and the puzzle
  corpus it bundles (see [harness.md](harness.md#new-app-ci-pipeline)).

## Spikes (throwaway, done)

Run before the steps; the write-ups are in [spikes/](spikes/README.md).

| Spike                                   | Success criteria                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Fallback                                                                                                                                                |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Astro 7 on workerd                      | Under `astro dev` and `astro build`: a page, an island imported from outside the app directory, a `ClientRouter` navigation beside the `?dialog=` router, a no-JS form POST → 303, the solver lazy-loaded in a Web Worker. One Preact instance in dev and prod. Tailwind `@source` picks up the shared directories. JS ≤ 40 KB gz on the puzzle page, ≤ 25 KB on home. Puzzle page render time measured. `node:zlib` (progress cookie) works under `nodejs_compat`. | Dev server on Node, Bun for the rest. Render above ~20 ms: cache the page shell at the edge and fill the player's parts from cookies with HTMLRewriter. |
| `cf` + Vite plugin v2 + Astro adapter   | Build, local dev in workerd, deploy, and a per-branch preview with its own DO storage (a namespace per DO class).                                                                                                                                                                                                                                                                                                                                                   | `wrangler preview` for previews until `cf` can make them.                                                                                               |
| Service worker + `ClientRouter` offline | 20 puzzle pages cached. Offline navigation between them. An uncached page: the overlay on a `ClientRouter` navigation, offline Home on a full page load. View transitions work. An old tab survives a deploy (old assets still served).                                                                                                                                                                                                                             | None recorded.                                                                                                                                          |
| DO entrypoint on Astro 7                | `src/worker.ts` exports a SQLite DO next to `handle()`. Works under `astro dev` in workerd. `deleteAll()` resets it for e2e. The adapter works with Vite 8 and `cf`.                                                                                                                                                                                                                                                                                                | None recorded. The framework fallback is the nearest: own thin layer (Hono + Vite + Preact, ~800 lines).                                                |
| Shared signals audit                    | A list of which islands share signals. The puzzle page collapses to one island root.                                                                                                                                                                                                                                                                                                                                                                                | Own thin layer (Hono + Vite + Preact, ~800 lines). This spike decides Astro over it.                                                                    |
| Solver in the browser                   | Time and peak memory of the TS solver in a Web Worker on a mid-range phone, for hints on the hardest shipped puzzles and for an editor board that exhausts the budget. This sets the offline/phone hint budget. For Rust, also WASM size and a match with `game/solver.ts` on the same handful (most blockers, highest `minMoves`, a few typical).                                                                                                                  | The outcomes are the fallbacks: TS is fine → compact TS (packed integer states in typed arrays) → Rust → WASM.                                          |
| DO round trip                           | A DO with `locationHint: "weur"` on a per-branch preview: round trip from Denmark measured, per-preview storage confirmed.                                                                                                                                                                                                                                                                                                                                          | None recorded. Placement is revisited if non-EU traffic grows.                                                                                          |
| Bun + Playwright + `bun test`           | Playwright runs under Bun. The shared tests pass under `bun test`.                                                                                                                                                                                                                                                                                                                                                                                                  | Vitest as the test runner.                                                                                                                              |

## Steps

Each step is its own PR. Step 0 moves the Deno app into `deno/`. Step 0.5 sets
the rules and the toolchain. Steps 1–6 build the new app and don't change the
Deno app's behaviour. Production doesn't change until step 7, apart from step
0's move.

### 0. Repo split

`git mv` the whole Deno app into `deno/`, unchanged. It touches:

- The Deno Deploy app directory (Settings → App Directory, today `(root)`) →
  `deno/`. Install and build commands stay `deno install` and `deno task build`,
  run from there.
- `deno-verify.yml` and `deno-e2e.yml`: `working-directory: deno/` plus path
  filters.
- `e2e/blast-radius.config.ts`: the globs get the `deno/` prefix, since
  `select-e2e-tests` sees repo-rooted git paths.
- `paseo.json`: the dev command becomes `cd deno && …`.
- `.vscode/settings.json`: `deno.enablePaths: ["deno/"]`.
- CLAUDE.md: split into the root and `deno/CLAUDE.md`; the skills: paths.

Code paths are cwd-relative (`Deno.cwd()`, `./static/puzzles`), so they keep
working.

Runbook notes:

- **The app directory setting is app-wide,** and PR 0's branch only builds after
  it flips. Order: flip the setting, rebuild PR 0's branch, check its branch
  URL, merge straight away. Nothing else merges in between.
- **Other open branches' previews break** until they're rebased onto the move;
  git's rename detection handles most of it.

### 0.5. Rules and guardrails

A starting point; the PR settles the details.

- `rules.md` (the personal rules, each naming what enforces it: construction,
  lint, a build check, a test, or review) and `design.md` as the north star: the
  app described as if it exists.
- The bare `web/` toolchain, no app yet: `package.json`, `bun.lock`,
  `tsconfig.json`, the Oxlint config with Skub's plugin, the `@playwright/test`
  config (the two-project matrix) and the CI job.
- Candidate enforcement, a starting point for the PR to settle: `game/` purity
  and `@/`/import order (Oxlint plugin); no `localStorage` (lint); the DOs only
  via `exports`; one island root per page (build check); every write answers 303
  (test over all routes); only the high score and solutions pages and the
  middleware read the store (lint on `db/` imports); JS changes presentation,
  not outcome (the e2e matrix); cookies only as the design's typed registry
  lists them (identity, progress, profile, the offline set, consent, the hint
  cookie; test); dialog, play state and offline set as pure functions (unit
  tests); size budgets in CI.

See [decision 56](decisions.md#56-pr-05-rules-and-guardrails-before-the-port).

### 1. Copy the core

Copy `game/` and the portable parts of `lib/` into `web/src/` and make the copy
Bun-clean. The Deno app doesn't change, so there are no dual-runtime
constraints:

- Tests use `bun:test`. `@std/assert` stays, from the JSR npm mirror
  (`@jsr/std__assert`, through `.npmrc`), so the port is a scripted import swap
  (`Deno.test(` → `test(` plus one import). Two tests that read files through
  Deno APIs switch to `node:fs`.
- Server-only code out of the copy's `game/` (decision 40), so the `game/`
  boundary rule is on from the start (it flags 7 violations today):
  - `game/cookies.ts`, `game/profile-cookie.ts` and `game/progress-cookie.ts`
    move out of `game/`, or take env and signing as parameters.
  - `loader.ts` and `solver-queue.ts` get `isDev` injected.
- Puzzles bundled at build time from `../deno/static/puzzles`, not read from
  disk. `names.ts` uses a JSON import.
- Temporal: Bun 1.4.5 has it natively. The polyfill is only for workerd, pending
  the Astro spike.
- Copied code and tests that break a step 0.5 rule (test shape, unit-test
  imports, coverage, complexity) are grandfathered by file, not rewritten
  ([harness.md](harness.md#grandfathering)).
- See [spikes/bun-toolchain.md](spikes/bun-toolchain.md) for the evidence.

### 2. Skeleton

The new app boots on workerd (the toolchain and CI are already there from step
0.5):

- The env module, the app-environment flag and secrets.
- The puzzle bundle wired into the build.
- Static assets, Tailwind 4 and the CSS budget.
- `web/`'s e2e plumbing: the shared helpers ported to `@playwright/test` (config
  from step 0.5) and a smoke test on the skeleton page. Flow tests are copied
  with their flows (step 4); the seeding endpoints come with the store (step 3).
  The Deno suite stays in `deno/` as is.
- The repo connected to Workers Builds for production deploys from `main`: root
  directory `web/`, `cf` build and deploy commands (not the dashboard's default
  `wrangler`). Not before `web/` exists, or every PR gets a failing check.
- Deploy config in Cloudflare: build variables for plain vars, Worker and
  Previews Base secrets for the rest
  ([decision 69](decisions.md#69-deploy-config-lives-in-cloudflare-workers-builds-builds-previews)).
- Previews built by Workers Builds (every push, no watch paths), not CI. CI
  waits for the "Workers Builds: skub" check run, then runs e2e against the
  preview, and deletes previews. The DO is reached through `exports`, never a
  named binding, so previews don't share storage
  ([decision 52](decisions.md#52-reach-the-do-through-exports-previews-through-cf-previews)).

### 3. Store

- The PuzzleDO, PlayerDO, HighscoreDO, FeedbackDO, RegistryDO and AuthDO,
  reached through `exports` (not named bindings), with their schemas, the outbox
  and the alarm drain
  ([decision 60](decisions.md#60-store-entity-durable-objects-with-the-puzzle-as-the-record)).
- Migrations tracked in a `schema_version` table (DO SQLite refuses
  `PRAGMA user_version`).
- Typed SQL helpers ([decision 63](decisions.md#63-sql-access-typed-helpers)).
- The solve as one PuzzleDO transaction; projections idempotent and monotonic.
- Store code on a minimal `exec(sql, ...params)` interface, with a handful of
  scenario tests on in-memory `bun:sqlite`.

### 4. Pages, by flow

One PR per flow. The flow's e2e tests are copied from `deno/` to `web/` as they
are. A flow is ported when they pass on its preview and its
[parity.md](parity.md) rows are ticked.

Everything is ported before the switch, local flows included. Kasper:
"Everything gets ported before cutover, even local flows."

**Flows stay as they are.** Today's JS-enabled flows are the reference for the
new app's behaviour and look. The 303 writes or the no-JS focus may change one
slightly; each such change is a deliberate test difference in
[parity.md](parity.md#deliberate-test-differences). Product changes come after
the switch
([decision 58](decisions.md#58-flows-stay-as-they-are-during-the-port)).

**E2E first for uncovered flows.** Every player-facing flow with no e2e today
gets its tests written against the Deno app before it is ported: hints, editor,
feedback, consent banner, cookie policy, login, "Play next", the share image,
the weekly high score, error pages and solution replay. The test must pass on
the Deno app, then are copied to `web/` and pass on the flow's preview. Keep it
lean: the core outcome only, from seeded state, per the existing e2e
conventions. Login seeds a session rather than driving Auth0.

1. Play and solve. May amend a rule from step 0.5; later flows follow the
   settled rules and can run in parallel.
2. Hints and Flash. Hints move to the browser: the solver in a Web Worker. With
   JS the hint POST records the spend only; without JS it solves on the server
   with a small budget.
3. Solutions and high score.
4. Archive and home.
5. Login and profile.
6. Editor, including submit. The editor solve moves to the Web Worker;
   `POST /api/solve` and the streamed solve are removed.
7. Feedback and policy pages.
8. Authoring (dev-only): the authoring tool (candidates, scoring, the metric
   catalog, calibration scripts, the `/candidates` routes and the promote flow)
   as dev-only pages rendered by Astro with the new app's UI, plus a dev-only
   Astro integration (`astro:server:setup`, in the Vite dev process on the host)
   for the save and promote endpoints that write `candidates/*.md` and
   `static/puzzles/*.md` in `deno/`. Excluded from production builds, so it has
   no preview e2e; it's done when saving and promoting work under `astro dev`.
   The scoring and calibration scripts moved with it, and were dropped with the
   computed scoring on 2027-01-02
   ([decision 104](decisions.md#104-the-authoring-tool-computes-no-score)).
9. Levels, after flows 1–8: easy, medium and hard replace Flash and the skill
   level, a deliberate product change before the switch
   ([decision 67](decisions.md#67-levels-replace-flash-and-skill-before-the-switch),
   [levels.md](levels.md)).

### 5. Offline

- The service worker and its build manifest (assets only).
- The offline set: a pure function in `game/` and a signed cookie, so each visit
  saves ~10 random unsolved puzzles plus the daily, the rest of the archive
  following slowly. One offline puzzle page shows them.
- Action descriptors in `game/actions/`, and `submitForm()` for every
  offline-capable write.
- The outbox: in `submitForm()`, with a ~5 s write timeout and a queue in
  IndexedDB. The page stays in place, and sends the queue on load, on `online`
  and on `visibilitychange`.
- Navigation: network first with a ~400 ms cache fallback for a fresh board; the
  offline dialog for a puzzle that isn't saved.
- The offline dialog, its page (`/offline?return=<url>`) and the offline
  solution dialog.
- "Play next" as a concrete link, picked from the offline set.
- Prefetch for the likely next page.
- The solver precached for offline hints.
- Login needs a connection: offline it lands on the offline page, with no extra
  text.
- The offline e2e scenarios in [harness.md](harness.md#offline-e2e).
- Budget: ≤ 5 KB gz added to the puzzle page, nothing on home before the service
  worker installs.

### 6. Platform

- Early Hints for CSS and fonts: built (`Link` header from middleware); the 103
  shows once the zone's Early Hints setting is on.
- The KV import, a replay through the outbox: backup JSONL → SQL, bots dropped,
  one of the four solution copies read, scores rebuilt, `auth` sub→playerId and
  sessions into the PlayerDO, editor drafts into the player's profile. Batched
  per PuzzleDO, profiles per player, chunked. Checked against the backup's
  solutions, players and stars. A script run by hand
  ([decision 85](decisions.md#85-the-import-is-run-by-hand)), about once a day
  while testing. The import also lands history on levels
  ([levels.md](levels.md), item 8): a full solve is stored with the authored
  level; Flash solves are left out (decision 95).
- Players who never solved or logged in are not in the backup and are not moved
  ([decision 100](decisions.md#100-players-with-no-solve-and-no-login-are-not-moved)).
- Workers tracing: on in the Worker config, and the traces show in the dashboard
  (Kasper, 2027-01-01).
- PostHog via `waitUntil`, with the `/ph` proxy kept: done
  (`server/analytics.ts`, `POSTHOG_API_KEY` in previews and production, events
  carry `environment`). The server sends pageviews and the Deno app's events:
  `puzzle_solved`, `hint_requested` (a new spend only), `tutorial_completed`
  (once per player), `puzzle_submitted`, `feedback_sent` and `cookie_consent`.
  `flash_enabled` and `skill_level_up` went with Flash and the skill level.
- Auth0 has `next.skub.app` as an allowed callback, for the switch-day
  rehearsal: Kasper logged in there on 2027-01-01.

### 7. Switch

The only step after step 0 that touches production. See
[the runbook](#switch-runbook).

**Done on 2027-01-02, at about 11:05 UTC.** What happened:

- Read-only went on at 10:55 UTC. The value has to be lowercase `true`: `TRUE`
  left it off. A POST to a route that doesn't exist told them apart (404 off,
  503 on).
- The final backup was the hourly one of 11:00 UTC, written at 11:01, identical
  to the one of 10:00.
- The import ran at 11:02 on it: 1,307 players, 72 solves added and 20,043 there
  already. Its check was clean except for the stars below, and its visit as the
  old app's players passed (37 of 37 sessions, 51 of 51 players without a
  login).
- The switch itself was a Worker route, `skub.app/*` on the `skub` Worker, not a
  DNS change: the record stays proxied and pointing at the Deno app, so a
  [rollback](#rollback) is deleting the route. A custom domain replaces it in
  [cleanup](#8-cleanup).
- No import ran after the switch (Kasper). A login made on the old app between
  11:01 and 11:05 UTC has to be made again.
- On `skub.app` afterwards, from Denmark: Home and a puzzle answered in 19 to 41
  ms, the high score in 85 to 160 ms, `/puzzles` in 167 to 249 ms (the accepted
  exception).

Open after it:

- **The import's check reports 1,068 bests of 159 players as a star short in the
  all-time high score, and they are right as they are.** Each is a player with a
  Pathfinder on one solve and a perfect on another (1,074 such pairs in the
  backup; the 400 that were probed all fit). The old app counted the better
  single solve, 100 points, and the high score holds that. The check expects the
  two combined, 150 points, as the new app has combined them since #633. The
  high score counts one solve per puzzle (Kasper, 2027-01-02: "no combination
  scoring"), so the combining comes out
  ([#724](https://github.com/kasperstorgaard/skub/pull/724)). Left for Kasper to
  decide after it: a player's own cards, profile and Home stats still show the
  best stars beside a Pathfinder from any solve; across levels, equal points go
  to the higher level, not to the Pathfinder; and all-time rows combined since
  #633 keep their points unless recomputed.
- **Flash-only solves are not in the new app**, and stay out (Kasper,
  2027-01-02). Of the 13 Flash solves in the backup, 11 sit beside a full solve
  of the same puzzle. The other two are Kasper's own, puzzles 308 and 14, so the
  one streak with a gap is his; solving the puzzle again fills it.
- Kasper deleted `IMPORT_SECRET` from the Worker and the `skub.app/switch-check`
  route, and detached `next.skub.app`, which no longer resolves (2027-01-02).
  The `/switch-check` page itself is still in the app until
  [cleanup](#8-cleanup). `READ_ONLY` stays on in Deno.

Before it, nothing was left to build, decide or measure (2027-01-02), besides
the standing checks in [the switch criterion](#the-switch-criterion).

Done:

- The solve POST took 359 ms on `next.skub.app`, against its 400 ms budget
  (2027-01-02, from Denmark). It is one sample, a test solve of an old puzzle
  whose store was probably asleep; the rehearsal checks it again. The same solve
  sent again, which stores nothing new, took 51 to 66 ms. On a preview 23 of 24
  solves took 230 to 400 ms: about 270 ms on a puzzle whose store was awake,
  about 375 ms on one whose store was not. One took 497 ms, a new player's first
  solve on a puzzle nobody had solved; the very first solve after the deploy,
  779 ms, is not counted. The test solve stays in the store: an anonymous
  player's, on puzzle 300.
- The switch goes without rate limiting (Kasper, 2027-01-02: "No rate limiting
  for now"). The zone had no WAF rule or rate limit on 2027-01-01
  (`specs/705-fix-unauth-abuse-guards.md`); it is an item under Hosting in
  [TODO.md](../../TODO.md).
- Offline play on an iPhone is out of scope for the switch (Kasper, 2027-01-02).
  No test runs it in Safari, and nobody checked it by hand.
- `/puzzles` speed is accepted for the switch (Kasper, 2027-01-02). It answered
  in 170 to 450 ms warm from the EU on `next.skub.app` (2027-01-01), over the
  150 ms budget; Home, a puzzle and the high score were under it. The page
  renders every day on each request, with no store read; the fix is an item
  under Performance in [TODO.md](../../TODO.md).
- Writes are not retried
  ([decision 105](decisions.md#105-writes-are-not-retried)); page-render reads
  are, once. `/highscore?period=all` answered 500 once as a new version went
  live (2026-12-29), then 200; the logs haven't confirmed a restart as the
  cause.
- The zone's performance settings are on, Early Hints included (Kasper,
  2027-01-02: "Already added all Cloudflare perf I could", "Early hints
  included"). The rehearsal still looks for the 103.
- `hello@skub.app` receives mail: a test mail arrived (Kasper, 2027-01-02).
- The `skub.app/switch-check` route is in place (Kasper, 2027-01-02), and the
  new app read his login cookies on the real domain: logged in, his name, his
  solved count. [Step 8](#switch-runbook) deletes it.
- No row in [parity.md](parity.md) says "not ported yet" (2027-01-02): error
  details in dev are ported, and the preview's dev panel is not kept.
- Logging in on `next.skub.app` works (Kasper, 2027-01-01).

### 8. Cleanup

After the switch, delete the Deno app entirely:

- Move what still lives in `deno/` into `web/`: the puzzle corpus and
  `candidates/`.
- Delete `deno/`, with its e2e suite, the Deno CI jobs and the KV Connect
  scripts.
- Drop the HighscoreDO's `best` and `total` tables, unread since everyone shares
  one high score, the PlayerDO profile's `skill` and `hard_mode` columns, its
  solves' `rank`, unread since progress is rebuilt solve by solve, and the star
  columns that items 12 to 14 of [stars.md](stars.md) leave unread.
- Once the rollback window is closed, `skub.app` becomes a custom domain of the
  Worker: delete the DNS record that points at the Deno app and the `skub.app/*`
  route.
- Moving `web/` to the repo root is optional.
- `mission.md`, `rules.md`, `design.md` and `harness.md` outlive the move: they
  move up to `docs/`. The rest of `docs/cloudflare-move/` stays as the move's
  record.
- Update CLAUDE.md and the skills.

Done:

- The puzzle corpus moved to `web/puzzles/` and the candidates to
  `web/candidates/`, with their history.
- `deno/` is deleted, with its e2e suite, the Deno CI jobs and the KV Connect
  scripts. A rollback needs no code from `main`.
- CLAUDE.md, the skills and the README describe `web/` alone: the `deno-deploy`,
  `architecture`, `frontend` and `observability` skills are gone.

Open:

- Drop the unread tables and columns.
- Make `skub.app` a custom domain, once the rollback window is closed.
- Move `web/` to the repo root, as its own PR.
- Move `mission.md`, `rules.md`, `design.md` and `harness.md` up to `docs/`.
- Remove the import and `/switch-check` from `web/`.
- Stop writing the legacy cookies once the rollback window is closed, and stop
  reading them after that ([rollback](#rollback)).
- Promote still writes `puzzles/manifest.json`, which only the Deno app read.
- The ruleset on `main` requires `verify`, `e2e tests` and
  `deploy/kasperstorgaard/ricochet`, which no longer report: it should require
  `verify-web` (Kasper).
- Deno Deploy can no longer build `main`: disconnect its GitHub integration
  (Kasper). Not checked: that `READ_ONLY` and `REMOVE_SW` still reach the
  deployed app without a build. If they don't, a rollback deploys from the
  commit before #725.

## Testing and the one-way import

- Before the switch the new app is tested on `skub.skub.workers.dev`, the
  production Worker with the imported data. Only Kasper tests there.
- `next.skub.app` is attached to the same Worker as a custom domain only on the
  day of the switch, briefly, to rehearse it ([runbook](#switch-runbook), step
  1).
- **The import** reads the Deno app's hourly backup and merges it into the DOs,
  run by hand:
  - One-way. Nothing flows back to the Deno app.
  - Idempotent: a solve stored already changes nothing; scores rebuilt.
  - Bots dropped.
  - Auth sessions and the legacy-session index (legacy session id → player id)
    come along every time, and the script checks that each one logs in the right
    player
    ([decision 61](decisions.md#61-legacy-cookies-keep-every-player-at-the-switch)).
- **Log in on the new app to see your real account.** The `auth` sub→userId
  mapping moves with the data, and wins over a login made on the new app before
  the first import.
- **Writes made on the new app stay there** and never flow back. Only Kasper
  tests on it, so what they add there goes live with the switch; nothing is
  emptied.
- The new app has its own address, not a feature flag on `skub.app`, so nothing
  new stands in front of production.

## Features during the transition

The port is planned at about a month. During it the Deno app ships only puzzles
and bug fixes
([decision 54](decisions.md#54-a-month-long-port-puzzles-and-bug-fixes-only)),
so these rules rarely fire. They still hold:

1. **A change to stored data on the Deno app** (a new KV key or field) adds its
   mapping to the import and the SQL schema in the same PR. Otherwise the data
   silently stops flowing to the new app.
2. **A change to `game/` logic on the Deno app** lands in both copies in the
   same PR, or gets a line in
   [parity.md](parity.md#game-changes-waiting-for-a-copy). There's no automated
   check: the copies differ on purpose.
3. **UI changes** land on the Deno app and get ported with their flow, or after
   it. A test change on the Deno app is copied to `web/` once the flow is
   ported, or gets a line in [parity.md](parity.md#deliberate-test-differences).

The Deno app keeps its retro themes until the switch. The new app doesn't port
them (see [decisions.md](decisions.md#25-retro-themes-are-cut)).

## Data moves whole

Every player who has solved a puzzle or logged in moves, with their name, theme,
draft, solutions, scores, ratings, feedback and login. A player who has done
neither is not moved
([decision 100](decisions.md#100-players-with-no-solve-and-no-login-are-not-moved)):
they keep their identity, without a name, theme, puzzle draft or finished
tutorial from the old app. Feedback they sent still moves. Every solution,
player and star in the last backup is in the new app at the switch, except Flash
solves, solves of removed puzzles and a player's repeat of a path they already
have. The ~1M bot `user` records stay behind.

## The switch criterion

The switch happens when the bugs are gone, not on a date:

- **Nobody has to log in again.** After the latest import every old session logs
  in the right player on the new app, and players without a login are recognised
  by their old cookie ([harness](harness.md#cookie-continuity-check)).
- The new app has run bug-free on real, near-live data on
  `skub.skub.workers.dev`.
- Each app's e2e suite passes, and the copies are in parity.
- Every row in [parity.md](parity.md) is ported, or marked not kept. That
  includes local flows: the dev-only authoring tool moves before the switch.
- The [mission's goals](mission.md#goals), budgets included, hold on
  `skub.skub.workers.dev`. They are checked again in the rehearsal, where the
  zone matters, and on `skub.app` after the switch. One exception: the time to
  first byte of `/puzzles`, accepted on 2027-01-02 ([step 7](#7-switch)).

## Non-goals

- Redesigning game rules or UI during the move. Ports first, then improvements.
- Redesigning data beyond what SQL makes natural.
- Migrating bot `user` records.

## Switch runbook

Preconditions: the [switch criterion](#the-switch-criterion) holds, the launch
letter's address, `hello@skub.app`, receives mail (Resend receiving, set up
2027-01-01; a test mail arrived on 2027-01-02), the Deno app can serve a
`/sw.js` that unregisters the new app's service worker and clears its caches
([rollback](#rollback)). Offline play on an iPhone is not one of them (out of
scope, Kasper, 2027-01-02).

1. **Rehearsal on `next.skub.app`**, before the read-only window:
   - Attach `next.skub.app` to the `skub` Worker as a custom domain (done
     2027-01-01).
   - Add it as an allowed callback in Auth0 (done 2027-01-01).
   - Add a line for it to PostHog's internal and test-account filter, which
     covered only previews and `skub.skub.workers.dev` (done 2027-01-01).
   - Check what the switch itself does and what only works on the zone, which
     `workers.dev` ignores: the certificate and routing, logging in, the Early
     Hints 103 and the other zone settings, and the perf budgets.
   - Detach it.

   It can't show what happens to players' cookies: neither app sets a `Domain`
   on its own cookies, so players' `skub.app` cookies (identity, session,
   progress) are never sent to `next.skub.app`. The import's `--check` and
   `skub.app/switch-check` cover that.
2. **Read-only window.** Turn on read-only mode on the Deno app: set
   `READ_ONLY=true` in the Deno Deploy console. Only `true` turns it on. Players
   can still read, play and log in; other writes are refused.
3. **Final backup** of Deno KV, with `deno/scripts/backup-kv.ts`.
4. **Final import** on top of what is there: it adds what is new, and the Deno
   app's names, logins and firsts win.
5. **Verify counts:** every solution, player and star in the backup is in the
   new app, apart from the skips the script names.
6. **Verify the drain:** the import's outbox has fully drained into the PlayerDO
   projections. Check: every PlayerDO's solve projection holds at least its
   solutions in the backup, and no outbox row is pending or dead. DNS waits for
   this, or streaks would read short.
7. **Cookie continuity check:** replay a real-format legacy cookie set against
   the final-import data ([harness](harness.md#cookie-continuity-check)). Same
   player, same streak, still logged in, new session cookie set.
8. **DNS:** point `skub.app` at the Worker. It's on Cloudflare DNS already.
   Right before and right after, import logins and sessions alone from a new
   backup, for whoever logged in since step 3. Before matters most: a session
   the new app doesn't know yet has its cookie cleared. Then delete the import
   secret from the Worker: whoever holds it could log in as anyone. Delete the
   `skub.app/switch-check` route too; the page and its middleware branch go with
   cleanup.
9. **Check** the perf budgets on `skub.app`: GET TTFB ≤ 150 ms warm from EU,
   solve POST ≤ 400 ms.

The new app signs with its own key, so the Deno-signed `profile` and `progress`
cookies fail verification once and are rebuilt from the imported store on each
player's first request
([decision 62](decisions.md#62-the-new-app-signs-cookies-with-its-own-key)).
Nobody logs in again and nobody gets a new identity, because the new app honours
the Deno app's raw `user_id` and `auth_session` cookies and issues its own
session cookie ([design](design.md#store),
[decision 61](decisions.md#61-legacy-cookies-keep-every-player-at-the-switch)).

## Rollback

Delete the `skub.app/*` route from the `skub` Worker, so `skub.app` reaches the
Deno app again, and turn its read-only mode off. It loses only the writes made
on the new app since the switch. Rollback is possible only while Deno Deploy
runs (until ~April 2027).

The new app's service worker stays on players' devices after a switch back, and
would go on serving its cached pages on `skub.app`. So turn on the Deno app's
removing `/sw.js` (set `REMOVE_SW=1` in the Deno Deploy console, unset it to
turn it off) when the route is deleted: the browser picks it up on the next
navigation, and it unregisters itself and clears the caches. Solves still
waiting on a device stay there, and are sent when the player next opens the new
app.

Until the rollback window closes, the new app writes the legacy `user_id` cookie
(and `auth_session` for logged-in players) beside its own session cookie, only
for players who arrived with them, so the Deno app recognises everyone it knew
after a switch back. Cookies signed with the new app's key fail verification
there too, and the Deno app rebuilds them from its own KV. Players new to the
new app never get them: a rollback can't carry their data. A player who logs in
on the new app during the window gets no `auth_session`, as the Deno app has no
record of that session; after a rollback they stay anonymous on that device
until they log in again. That is intended. When the window closes, it stops
writing them; reading them stays until cleanup.

## Risks

| Risk                          | Why it matters                                                                                                                                                                  | Mitigation                                                                                                                                                          |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Solver on phones              | The solver runs only in the browser. Hard puzzles and big editor boards may be slow or run out of memory on mid-range phones.                                                   | The solver spike sets a lower offline/phone budget; positions over it say "No hint available from here". Compact TS if TS is too slow.                              |
| `cf` and Vite plugin v2 beta  | Both are beta. Wrangler gets 18 months after the `cf` beta ends.                                                                                                                | Spiked: `cf` replaces Wrangler fully. Deploy and previews checked; previews isolate DO storage only via `exports`, not a named binding.                             |
| Astro adapter vs Vite 8       | `@astrojs/cloudflare` has to work with Vite 8, `cf` and the plugin v2, and export the DOs.                                                                                      | The DO entrypoint spike. Fallback: own thin layer (Hono + Vite + Preact, ~800 lines).                                                                               |
| Hot-DO ceiling                | ~1,000 req/s soft limit and 10 GB per object. `locationHint` is best effort and permanent once set.                                                                             | Skub's write rate is far below the limit. Shard when a limit is measured: drafts first, then by puzzle. Revisit placement if non-EU traffic grows.                  |
| Data drift                    | The Deno app keeps shipping. A new KV key or field the import doesn't map silently stops flowing to the new app.                                                                | The same-PR rule. Counts verified at every import.                                                                                                                  |
| `game/` copy drift            | No code is shared. A rule change on the Deno app that misses the new app's copy plays differently on the new app.                                                               | The same-PR rule, or a line in parity.md. A game rule's e2e test fails on the new app if the copy misses it.                                                        |
| Test drift between the copies | The two e2e suites are separate copies. A test changed on one app and not the other stops them comparing.                                                                       | The parity rule: ported tests are copied as they are; deliberate differences get a line in parity.md.                                                               |
| Rules too tight early         | Step 0.5 writes the rules before any flow is ported.                                                                                                                            | Play and solve may amend a rule; later flows follow the settled rules.                                                                                              |
| PR 0's Deploy setting         | Deno Deploy's app directory is app-wide. Open branches' previews break until rebased, and PR 0 is a production deploy before the switch.                                        | Confirm the setting exists first; fallback: Deno at the root, the new app in `next/`. Verify on PR 0's branch URL, flip the setting as it merges.                   |
| Safari eviction               | Safari can evict a site's caches and IndexedDB. Cached pages and queued outbox writes would go with them. Safari also lacks the service worker `cookieStore`.                   | `navigator.storage.persist()` when a solve is queued. The cache is insurance: online, pages always come from the network. Little is lost, as puzzle files are tiny. |
| Safari, untested              | ITP can wipe storage after 7 days, the outbox included. Cross-document view transitions need Safari 18.2+, and Firefox doesn't support them yet (those browsers just navigate). | The page sends the queue, so cookies are stored as for any write (decision 77). `visibilitychange` as a sync trigger.                                               |
| Unreleased puzzles leaking    | Static files serve them today.                                                                                                                                                  | Puzzles bundled at build. The offline set only picks released puzzles, and a test checks it.                                                                        |
| Deadline                      | Deno Deploy shuts down around April 2027. Rollback ends with it.                                                                                                                | The port is planned at about a month, leaving months of rollback window. The switch waits for bugs, not a date, but within that limit.                              |
