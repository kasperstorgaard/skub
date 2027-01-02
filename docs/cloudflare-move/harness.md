# Harness

The tooling that keeps Skub moving toward the [north star](design.md):
guardrails for the new app that outlive the switch; tooling only for keeping the
two apps in sync is left out
([decision 54](decisions.md#54-a-month-long-port-puzzles-and-bug-fixes-only)).
Each entry says what it is, why we need it, when it lands (the
[rollout](rollout.md) step), and when it's done.

## Grandfathering

A new rule, or code copied over in the port, lands with its existing violations
grandfathered, not fixed in the same change. Never when building new: new code
follows every rule. Fixing many things in one go is a recipe for regressions.

- The rule is on for all new code from the commit it lands in.
- Each violation it finds today is exempted by name, per file, in the tool's own
  config: an Oxlint `overrides` entry, a `coveragePathIgnorePatterns` entry.
  Never a blanket disable, never a lowered threshold for everyone.
- Each list carries a one-line comment saying it only shrinks.
- A file comes off the list in its own small change, or when a flow PR touches
  it anyway.

| Harness                                                                                          | Step     |
| ------------------------------------------------------------------------------------------------ | -------- |
| [Solver budget probe](#solver-budget-probe)                                                      | spikes   |
| [DO round-trip probe](#do-round-trip-probe)                                                      | spikes   |
| [Unit tests under `bun test`](#unit-tests-under-bun-test)                                        | 0.5, 1   |
| [Import rules lint](#import-rules-lint)                                                          | 0.5, 1   |
| [New app CI pipeline](#new-app-ci-pipeline)                                                      | 0.5      |
| [Per-push previews](#per-push-previews)                                                          | 2        |
| [E2E suite on `@playwright/test`](#e2e-suite-on-playwrighttest)                                  | 0.5, 2   |
| [E2E matrix and accessibility](#e2e-matrix-and-accessibility)                                    | 0.5      |
| [E2E for uncovered flows, on the Deno app first](#e2e-for-uncovered-flows-on-the-deno-app-first) | 4        |
| [Perf budget checks](#perf-budget-checks)                                                        | 2–7      |
| [Store scenario tests](#store-scenario-tests)                                                    | 3        |
| [KV → SQL import](#kv--sql-import)                                                               | 6        |
| [Service worker manifest plugin](#service-worker-manifest-plugin)                                | 5        |
| [Offline e2e](#offline-e2e)                                                                      | 5        |
| [Deno cookie fixtures](#deno-cookie-fixtures)                                                    | 2        |
| [Cookie continuity check](#cookie-continuity-check)                                              | before 7 |
| [Workers tracing](#workers-tracing)                                                              | 6        |
| [Read-only mode on the Deno app](#read-only-mode-on-the-deno-app)                                | before 7 |
| [Dev-only authoring integration](#dev-only-authoring-integration)                                | 4        |

## Solver budget probe

- **What:** a measurement run of the TS solver in a Web Worker on a mid-range
  phone: time and peak memory for hints on the hardest shipped puzzles and for
  an editor board that exhausts the budget. For Rust, also WASM size and load
  time.
- **Why:** the solver runs only in the browser. Hints allow 7M states and the
  editor 3M (~175 MB measured in Deno today), which a phone may not manage.
- **When:** the spikes.
- **Done when:** the numbers set the offline/phone hint budget and pick one
  outcome: TS is fine, compact TS, or Rust → WASM.
- **Status:** desktop run done: TS is fine, budgets in design.md
  ([solver spike](spikes/solver-budget.md)). No real phone measurement: the
  phone budget stays an estimate
  ([decision 51](decisions.md#51-big-boards-may-fail-hints)).

## DO round-trip probe

- **What:** a DO with `locationHint: "weur"` on a per-branch preview, timed from
  Denmark.
- **Why:** the solve POST budget (≤ 400 ms) and TTFB on the few store-backed
  GETs depend on it.
- **When:** the spikes.
- **Done when:** the round trip is measured and per-preview storage is
  confirmed.
- **Status:** done. Edge CPH, DO in AMS: warm GET + 1 DO read p50 40 ms, POST +
  1 DO write p50 37 ms; per-preview storage needs `exports`
  ([spike](spikes/astro-workerd.md#round-trips-deployed-from-denmark-edge-cph-do-in-ams)).

## Unit tests under `bun test`

- **What:** the new app's copies of the `game/` and `lib/` unit tests run under
  `bun test`. Each imports `test` from `bun:test`; `@std/assert` comes from npm
  (`@jsr/std__assert`). The port is scripted (`Deno.test(` → `test(` plus one
  import). Vitest is the fallback runner. New `game/` tests join them: the
  offline-set function (10 unsolved at random, onboarding first, daily always
  in, released only).

- **Why:** the copied code must keep its behaviour on the new runtime. The tests
  prove it.
- **When:** the runner in step 0.5, the copied tests in step 1 (spiked with
  `node:test`: 24 of 31 files passed after the swap; the rest wait on step 1's
  source changes).
- **Done when:** every copied test passes under `bun test` in the new app's CI.

## Import rules lint

- **What:** a port of `plugins/lint-imports.ts` to an Oxlint JS plugin. Today it
  enforces the `@/` alias for cross-folder imports and two sorted import groups
  (third-party, then project). It gains one boundary rule: `game/` never imports
  server-only code (DB, env, cookie signing).
- **Why:** the new app keeps today's import style under Oxlint, and `game/`
  stays bundleable into the service worker.
- **When:** the plugin and CI in step 0.5, run on the copied code in step 1.
- **Done when:** Oxlint reports the same violations on the copied code as
  `deno lint` does on the original, with autofix, and a server-only import from
  `game/` fails the lint.
- **Boundary rule limits:** it is per file, so it doesn't see transitive imports
  (`game/` → `lib/x.ts` → `lib/env.ts`); each such module is added to its list.
  Type-only imports pass. It can only be turned on once step 1 has moved the 7
  violations out of the copy.
- **Tooling notes:**
  - Pin Oxlint: JS plugins are alpha and not under semver.
  - Run `oxlint --fix` twice: overlapping fixes need a second pass.
  - The TS plugin needs Bun or Node ≥ 22.18.
  - `deno-lint-ignore` comments aren't honoured; in the copied code they become
    `oxlint-disable` comments, or go.
  - `lint-imports_test.ts` gets a twin on Oxlint's `RuleTester`.

## New app CI pipeline

- **What:** the new app's jobs in the root workflows, path-filtered to `web/**`
  (see [rollout.md](rollout.md#repo-shape)): Oxfmt, Oxlint, `tsc`, `bun test`,
  build, CSS budget, and `web/`'s own e2e suite against the per-branch preview
  Workers Builds deploys (CI waits for its check run).
- **Tooling notes:**
  - Always `bunx --bun` for Playwright and Oxlint, or they silently run on Node
    through their shebang.
  - Astro commands (dev, build, preview) run on Node ≥ 22.18: the workflow sets
    up both Node and Bun.
  - Turning on `verbatimModuleSyntax` needs about 32 `import type` fixes, all
    autofixable.
  - A draft workflow is on the spike branch
    ([spikes/bun-toolchain.md](spikes/bun-toolchain.md)).
- **Why:** the Deno jobs keep running for `deno/**` until cleanup. Today's e2e
  trigger depends on Deno Deploy's `deployment_status` events, which the new app
  doesn't send.
- **When:** the checks in step 0.5; build, budgets, preview and e2e in step 2.
- **Done when:** every PR touching `web/` runs it, and its e2e job runs against
  that branch's preview.
- **The corpus is the one `deno/` path it watches:** a change under
  `deno/static/puzzles/` runs the whole pipeline and every e2e test, since
  `web/` bundles it at build time. Nothing else in `deno/` triggers it.
- **Blast radius:** carries over. A change runs the nearest `_e2e/` page tests
  of each affected route plus every journey; the graph comes from Bun's import
  scanner.

## Per-push previews

- **What:** Workers Builds deploys a Worker Preview per push
  (`<branch-slug>-<short sha>`, via `web/scripts/preview-deploy.sh`; no build
  watch paths, so every push builds,
  [decision 69](decisions.md#69-deploy-config-lives-in-cloudflare-workers-builds-builds-previews)),
  and e2e runs against that one. CI waits for the "Workers Builds: skub" check
  run on the head SHA, derives the URL from the name and waits for it to answer.
  Its DO namespaces are new, so the store is empty by construction: no reset
  endpoint. The only test-only code is the seeding endpoints
  (`POST /api/e2e/users`, `POST /api/e2e/solutions`, `POST /api/e2e/sessions`),
  behind `E2E_SECRET`, which is bound on previews only. A second preview named
  after the branch is deployed too, as the stable URL for humans. Lower PRs of a
  stack get previews and unit checks, lint and build but no e2e; the tip's e2e
  covers the whole stack, since it diffs against main. A PR is a tip when no
  open PR uses its branch as base.
- **Why:** e2e starts from clean data on every run. Today all previews share one
  database.
- **When:** spiked, wired in step 2.
- **Done when:** two runs can't see each other's data, and the app's only
  test-only code is those seeding endpoints, absent in production.
- **Cleanup:** Builds doesn't delete previews. The push's preview lives only for
  its e2e run: a CI job deletes it afterwards, pass or fail
  (`cf previews delete <name> --worker skub --force`). A lower stack PR's push
  preview is deleted once its e2e is skipped. Every PR's branch preview is
  deleted when the PR closes. A sweep every 6 hours (`web-preview-sweep.yml`)
  deletes the rest: previews of drafts, branches without a PR, PRs without
  `web/` changes and failed runs, found from GitHub's recent commits and
  branches since preview names are deterministic. The binding limit is the
  account-wide 100 Durable Object namespaces on Free, about 6 per preview (one
  per DO class); eviction at 100 previews per Worker is only a backstop.
- Through `cf`; there is no Wrangler.
- **Status:** done in the spike: `cf previews deploy --preview-name`, a fresh
  preview per push. The DO must be reached through `exports`; a named binding
  shares main's storage
  ([spike](spikes/astro-workerd.md#round-trips-deployed-from-denmark-edge-cph-do-in-ams)).

## E2E suite on `@playwright/test`

- **What:** `web/`'s own copy of the e2e suite: today's suite (Playwright
  library inside `Deno.test`) ported to `@playwright/test` under
  `bunx --bun playwright test`, with the base URL as config. `deno/` keeps its
  suite as is. The seeding endpoints (`POST /api/e2e/users`,
  `POST /api/e2e/solutions`) exist on both apps. `web/` needs no
  `GET`/`DELETE /api/e2e/users/[userId]`: the store starts empty.
- **Why:** it is the parity check. It asserts what players see, so the copies
  stay comparable. Tests are copied as they are; an assertion changes only where
  the behaviour deliberately differs, with a line in
  [parity.md](parity.md#deliberate-test-differences).
- **When:** the config in step 0.5, the helpers and a smoke test in step 2. Each
  flow's tests are copied in step 4.
- **Done when:** the web suite passes against the new app's preview, and a
  flow's copied tests pass there before that flow counts as ported.

## E2E matrix and accessibility

- **What:** `web/`'s suite only. Two Playwright projects: `mobile` (phone
  viewport, touch, JS on, WebKit with an iPhone profile; WebKit is the lead's
  suggestion) and `desktop-nojs` (desktop Chromium, JS off). Every test runs in
  both unless tagged `@js-only` (hints, solver), `@desktop-only` /
  `@mobile-only` (layout) or `@nojs-only` (rare no-JS fallbacks); each project
  uses `grepInvert` on the tags it doesn't cover. `@offline` tests run only in a
  third project, `mobile-offline` (Chromium, phone profile). Tests use
  `getByRole` and `getByLabel` only, never CSS selectors. A few lean tests cover
  keyboard play, focus into and out of dialogs, and skip links. No axe.
- **Why:** it enforces "JS changes presentation, not outcome", and tests the
  accessible names. See
  [decision 57](decisions.md#57-e2e-matrix-and-accessibility-through-e2e).
- **When:** step 0.5 (config); tags added as the suite is ported.
- **Done when:** both projects run in CI and each test is in the right ones.

## E2E for uncovered flows, on the Deno app first

- **What:** e2e tests for every player-facing flow with none today, written
  against the Deno app before that flow is ported: hints, editor, feedback,
  consent banner, cookie policy, login, "Play next" (`/puzzles/recommended`),
  the share image (`og-image`), the weekly high score, error pages and solution
  replay. Lean: the core outcome only, from seeded state, per the existing e2e
  conventions. Login seeds a session rather than driving Auth0.
- **Why:** a port can only be checked against a test that already passes on the
  original. Otherwise the parity check has gaps exactly where nothing is tested.
- **When:** step 4, at the start of each flow's PR.
- **Done when:** the test passes on the Deno app, then its copy passes on the
  flow's preview. [parity.md](parity.md) marks which rows need it.

## Perf budget checks

- **What:** checks against the budgets in [mission.md](mission.md#goals):
  - JS ≤ 40 KB gz puzzle page (the lazy-loaded solver excluded), ≤ 25 KB home;
    CSS ≤ 16 KB gz entry and ≤ 6 KB gz per theme, as `scripts/check-css.ts`
    enforces today. In CI, on every build. The CSS check keeps today's
    unresolved `var(--…)` check.
  - Service worker: ≤ 5 KB gz added to the puzzle page, nothing on home before
    install. In CI from step 5.
  - Puzzle page render time in workerd: measured in the Astro spike; above ~20
    ms, revisit edge-caching the shell.
  - GET TTFB ≤ 150 ms warm from EU, solve POST ≤ 400 ms: measured on
    `skub.skub.workers.dev` before the switch, on `next.skub.app` in the
    switch-day rehearsal, where the zone applies, and on `skub.app` after.
- **Why:** performance is the first principle. A budget nobody measures drifts.
- **When:** size checks in step 2, render time in the spikes, TTFB and solve
  before step 7.
- **Done when:** size budgets fail the build when exceeded, and the TTFB and
  solve numbers are recorded for the switch.
- **Open:** how TTFB from EU is measured.
- **JS check:** per page, from the build: the island chunk, the renderer and
  their static imports. Dynamic imports (the lazy solver) are never counted. The
  per-page numbers live in one place, `web/scripts/lib/page-js.ts`; the figures
  above are the targets it enforces.
- **Status:** spike numbers from Denmark on workers.dev meet both budgets: GET +
  1 DO read p95 67 ms, POST + 1 DO write p95 61 ms
  ([spike](spikes/astro-workerd.md#round-trips-deployed-from-denmark-edge-cph-do-in-ams)).

## Store scenario tests

- **What:** a handful of tests at the level of store operations, e.g. "a solve
  claims the path and computes its stars", plus the outbox: a redelivered
  projection changes nothing, and a failing delivery marks the row dead after N
  attempts. Store code takes a minimal `exec(sql, ...params)` interface, so they
  run on in-memory `bun:sqlite`. The migration runner keeps the schema version
  in a `schema_version` table, since DO SQLite refuses `PRAGMA user_version`.
- **Why:** the PuzzleDO transaction replaces KV retry loops and multi-key
  atomics. Kasper: "some, but don't start testing SQL lib, more like
  integration".
- **When:** step 3.
- **Done when:** the solve, dedup, path claim, star computation and outbox
  redelivery each have a scenario. No test per query.

## KV → SQL import

- **What:** a script that reads the hourly backup (JSONL) and posts it to an
  endpoint on the new app, which answers only while the import secret is set.
  Bots dropped, one of the four solution copies read, scores rebuilt, `auth`
  sub→playerId and sessions into the PlayerDO, editor drafts into the player's
  profile. A replay through the outbox
  ([decision 60](decisions.md#60-store-entity-durable-objects-with-the-puzzle-as-the-record)):
  batched per PuzzleDO, profiles per player, chunked. Idempotent
  (`ON CONFLICT
  DO NOTHING` on ids).
- **Why:** the data moves one way, many times: about once a day while testing,
  so bugs show on real players' data, and once more at the switch. Run by hand
  ([decision 85](decisions.md#85-the-import-is-run-by-hand)).
- **When:** step 6.
- **Done when:** after an import, every solution, player and star in the backup
  is in the new app, apart from the skips the script names, and a second import
  of the same backup changes nothing.

## Deno cookie fixtures

- **What:** unit tests whose fixtures are a `progress` and a `profile` cookie
  written by the Deno app (real format, dev key). The new app's `server/` cookie
  code must read them to the same values.
- **Why:** the copied cookie code must keep the Deno format: the same encoding
  of progress, scores and profile. The keys differ at the switch
  ([decision 62](decisions.md#62-the-new-app-signs-cookies-with-its-own-key)),
  so continuity itself comes from the rebuild, which the cookie continuity check
  covers.
- **When:** step 2, the first step that wires the cookie code in `server/`.
- **Done when:** both fixtures decode to the values the Deno app wrote, and
  re-encoding the progress one round-trips. The profile one is only read: `web/`
  no longer writes `skillLevel`.

## Cookie continuity check

- **What:** a script that replays a real-format legacy cookie set (`user_id`,
  `auth_session`, `profile`, `progress`) against a preview with imported data.
  The `profile` and `progress` cookies are signed with the Deno key, so they
  must be rejected and rebuilt, not accepted
  ([decision 62](decisions.md#62-the-new-app-signs-cookies-with-its-own-key)).
  It asserts the same player, the same streak, name and theme after the rebuild,
  still logged in, and that the response sets the new session cookie. It also
  asserts two cases: a logged-in second device whose `user_id` differs from the
  session's player (the session's player wins), and logout (a follow-up request
  is anonymous with a new id, every identity cookie cleared).
- **Why:** the new app is tested on other hosts (`skub.skub.workers.dev`, then
  `next.skub.app`). Neither app sets a `Domain` on its own cookies, so players'
  `skub.app` cookies (identity, session, progress) are never sent there, and old
  cookies don't meet the new code.
- **On real data:** the import's own check visits the new app with every old
  session after each import. A `skub.app/switch-check` page, one Worker route on
  the live domain, shows who a real browser's old cookies log in as. It sets no
  cookies and the rest of `skub.app` stays on the Deno app.
- **Status:** the import's `--check` runs all of it from the backup's own
  players (`web/scripts/lib/import-visit.ts`); each case prints its own line.
- **When:** before step 7, and again in the switch runbook after the final
  import.
- **Done when:** the assertions pass for an anonymous player, a logged-in
  player, a logged-in player with no `profile` cookie (the index path) and a
  logged-in second device. A stale `auth_session` falls through to `user_id` and
  its cookie is cleared. A player with only a profile is not in the backup and
  is not moved
  ([decision 100](decisions.md#100-players-with-no-solve-and-no-login-are-not-moved)).

## Service worker manifest plugin

- **What:** an Astro integration that inlines every hashed asset of the build
  and a build version into `sw.ts`. Pages carry the version as `x-build`. Assets
  only: puzzle files are saved later, from the page's list.
- **Why:** the service worker precaches every asset from it into a cache per
  build, pruned on activate, so an old tab keeps working.
- **When:** step 5.
- **Done when:** the manifest matches the build and holds no puzzle URLs.
- **Status:** landed (`web/integrations/service-worker.ts`). The list is read
  from the built `_astro/` folder, and the version is also defined as
  `BUILD_VERSION`, which the middleware sends as `x-build`.

## Offline e2e

- **What:** Playwright offline emulation, in the new app only, on mobile
  Chromium: Playwright's WebKit runs the service worker but fails every page
  load under `setOffline`. Offline on Safari is untested, and out of scope for
  the switch. Scenarios:
  - Solve in a tunnel (requests hang) → the player stays in place with the
    offline solution dialog → reconnect → the celebration.
  - The same for a named and an unnamed player (the queued name).
  - A full page load offline → the offline page → on by itself once online.
  - A page that hangs gives way to its stand-in after 3 s: checked by hand on
    the preview, as faking a hang needs `route()`, which e2e doesn't use.
  - A lost response replays without a duplicate solve.
  - The first visit saves the first set, and its puzzles play offline.
  - A page left open saves puzzles outside the set too.
  - Offline "Play next" lands on a saved puzzle.
  - From the spike: offline navigation between cached pages, islands hydrating
    on a cached page (the `ignoreVary` regression), a form sent before hydration
    going to the network.
- **By hand:** an old tab surviving a deploy needs two builds on one address,
  and CI tests the per-push previews, which have one each. The branch preview
  keeps its address, so two pushes to it are a real deploy: check there that an
  old tab keeps its build's cache. When the worker's caching changes, also build
  twice (the second with a changed solver, so a chunk's name differs), serve
  each build's `sw.js` and `_astro/` from a throwaway static server that sends
  `x-build` on pages and can switch builds, and drive it with headless Chromium:
  - an old tab loads a chunk it hadn't loaded, after the new worker activates;
  - its cache goes once it is closed and a later build activates;
  - a tab without a note keeps every cache. Poll with `page.evaluate`:
    `waitForFunction` doesn't wait on an async predicate.
- **Why:** the outbox and cache are invisible until they fail.
- **When:** step 5.
- **Done when:** every scenario passes on the preview.

## Workers tracing

- **What:** Cloudflare's built-in Workers tracing, switched on in the Worker
  config. No external backend, no `@opentelemetry/api`.
- **Why:** off Deno Deploy, `@opentelemetry/api` silently no-ops. The perf work
  reads these traces.
- **When:** step 6.
- **Done when:** a page request and a solve show up as traces with their spans
  in the Cloudflare dashboard.

## Read-only mode on the Deno app

- **What:** a switch on the Deno app that refuses writes while pages still
  serve.
- **Why:** the switch runbook starts with a read-only window, so the final
  backup holds every write.
- **When:** before step 7, as a PR on the Deno app.
- **Done when:** with it on, no KV write happens except logging in, and players
  see plainly that saving is paused. Logins made meanwhile come along with the
  extra imports around DNS.
- **Status:** landed (`deno/middleware/read-only.ts`). `READ_ONLY=true` in the
  Deno Deploy console turns it on; no other value does. A refused write answers
  503: JSON for a fetch, the error page for a form post.

## Dev-only authoring integration

- **What:** a small Astro integration on the `astro:server:setup` hook. It runs
  in the Vite dev process on the host, not in workerd, and provides the save and
  promote endpoints that write `candidates/*.md` and `static/puzzles/*.md` (in
  `deno/` until cleanup).
- **Why:** the authoring tool moves into the new app as dev-only pages, and
  workerd has no filesystem. This is what lets the Deno app be deleted.
- **When:** step 4, as the "Authoring (dev-only)" flow, before the switch.
- **Done when:** saving and promoting a candidate work under `astro dev`, and a
  production build contains neither the authoring pages nor the endpoints.
