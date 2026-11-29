# North star architecture

The architecture counterpart of the [mission](mission.md): the constraints every
change to Skub is reviewed against. Rules only. How we currently think it should
go (mechanisms, libraries, sizes, timeouts) lives in [design.md](design.md);
reasons and rejected options in [decisions.md](decisions.md); the order of work
in [rollout.md](rollout.md).

## How to read the rules

A rule is a constraint on behaviour or structure that a future change could
break and that blocks a PR. It states an outcome, so another solid approach can
satisfy it; the mechanism is in design.md and may change. Rules have stable IDs
(section prefix plus number, e.g. `S2`, `A6`) that other docs and reviews cite.
Prefixes: `I` invariants, `R` runtime, `S` store, `F` framework, `W` write
model, `A` alignment, `O` offline, `C` caching, `SV` solver, `TC` toolchain,
`CD` code, `UT` unit tests, `ET` e2e tests, `PV` platform and previews, `AU`
authoring.

Each rule ends with its enforcer, and the harness is not just tests. Prefer, in
this order:

1. _construction_: the types, the module layout or the API make the violation
   impossible (a function signature that only accepts the request, a store
   interface that only exposes the transaction, a branded type for signed
   cookies).
2. _static_: _lint_ (`bun run lint`), typecheck, layer rules, _coverage gate_.
3. _build check_ over the output, stated as a positive equality, never "X is
   absent".
4. _unit test_ or _e2e_, only when behaviour itself is the rule (state
   functions, replay, the e2e matrix); _ci_ is another CI job.
5. _review_.

An enforcer not built yet names its step in the [rollout](rollout.md); until
then the rule is held by review. A new rule lands with its existing violations
grandfathered ([harness.md](harness.md#grandfathering)).

## Invariants

Cross-cutting rules, each with its own enforcer. The alignment rules A1–A7 are
in [their own section](#clientserver-alignment).

- **I1.** Pages render from the URL, signed cookies and the puzzles shipped with
  the build. Only the high score and solutions pages read the store. The one
  other reader is the middleware, when a signed cookie is missing and it
  rebuilds it. — _lint_ (step 2: only those page files and the middleware may
  import `db/`)
- **I2.** Every flow works without JS, except the editor and hints. — _e2e_
  (`desktop-nojs`)
- **I3.** Every write is safe to replay: a repeat has no further effect. —
  _construction_ (write operations take the client-made id, and the schema's
  unique index backs it, step 3), _unit test_ (store scenario)
- **I4.** Cookies are set by the server. The offline write queue is the one
  client-side persistence. — _construction_ (cookies go through the typed
  registry, A3), _lint_ (no `localStorage`/`sessionStorage`)
- **I5.** The HTML is always the server's. The service worker caches pages; it
  never renders them. — _review_, _e2e_ (offline, step 5)
- **I6.** Unreleased puzzles never ship publicly: not as static files, not in
  the offline set, not in the service worker's precache. The service worker
  never caches other players' data. — _build check_ (step 2: the bundled puzzle
  list equals the released list; the service worker manifest holds exactly the
  build's hashed assets), _unit test_ (offline set), _review_ (other players'
  data)
- **I7.** No code is imported from the Deno app. The puzzle corpus is the one
  thing read from `deno/`, at build time, until cleanup. — _lint_ (step 1: no
  imports from outside `web/`)

## Runtime and host

- **R1.** One deployable serves pages, form POSTs, API endpoints, middleware and
  the cron. No separate server, no separate serverless function. — _review_
- **R2.** The server is I/O-only. It runs no search: a solve or submit is
  verified by replaying the moves, and stars come from the puzzle's static
  minimum moves. — _lint_ (step 2: `server/` and `db/` don't import the solver),
  _review_
- **R3.** Environment is read in one place on the server. `game/` never reads
  it. — _construction_ (one env module), _lint_ (`game/` has no env access)

## Store

- **S1.** Every preview has its own store. The Worker reaches the store in a way
  that never shares the main Worker's storage with a preview
  ([decision 52](decisions.md#52-reach-the-do-through-exports-previews-through-cf-previews)).
  — _construction_ (one store accessor reaches it, step 3), _review_ until then
- **S2.** A solve is atomic: the solution is stored once, the path claimed and
  the score awarded together. No retry loops, no best-effort follow-up writes. —
  _construction_ (the store exposes the solve only as one operation, step 3),
  _unit test_ (store scenario)
- **S3.** Store code depends on a minimal SQL-execution interface, so tests run
  it in memory. Tests are a handful of scenarios at the level of store
  operations, not of the SQL library or each query. — _lint_ (step 3: store code
  imports only the interface), _review_ (test shape)
- **S4.** A solution is one row. Lookups by puzzle, user, user and puzzle, and
  canonical path are indexes on that row, not copies. — _review_

## Framework and rendering

- **F1.** Pages are thin shells; logic lives in components, islands and `game/`.
  — _review_
- **F2.** A page whose interactive parts share state has a single owner of that
  state, with the board and dialogs as its children. — _build check_ (step 2:
  island roots counted per page in the build output)
- **F3.** Server-rendered content passed into an interactive part ships no
  client code. — _review_
- **F4.** Moves don't navigate. They update the URL in place, without a page
  swap that would remount the board. — _e2e_ (a move triggers no navigation,
  step 4)
- **F5.** Back and forward work across client navigation: history state survives
  and no interactive part goes stale. — _e2e_ (back and forward navigation,
  step 4)
- **F6.** Static pages (cookie policy and similar) are built ahead of time, not
  rendered per request. — _build check_ (step 2)
- **F7.** Puzzles and names ship with the build. No runtime disk reads. — _lint_
  (step 2: no file-system imports in `src/`)
- **F8.** "Play next" is a concrete link to a puzzle page, not to a redirecting
  route. It picks from the player's offline set, so offline it lands on a cached
  page. — _e2e_ (step 4)
- **F9.** Themes are colour-only variants of one look, plus high-contrast for
  accessibility. An unknown saved theme falls back to the default. —
  _construction_ (theme ids are a closed type; an unknown one falls back)

## Write model

- **W1.** One endpoint per write, whatever the source: a no-JS form POST, a JS
  submit of the same form data or a replay of a queued write. Each answers with
  a 303 and carries a client-made id, so a duplicate is a no-op (I3). —
  _construction_ (write routes are built from the action descriptors, O8, step
  4), _e2e_ (every write route, both projects)
- **W2.** The client predicts, the server confirms. `game/` runs on both sides,
  so the page shows the result at once. The 303 lands on the same URL, and its
  `Set-Cookie` updates progress. — _e2e_ (A5)
- **W3.** Online-only is short: login, and any write whose action isn't flagged
  `offline`. — _construction_ (the descriptor's `offline` flag, O8, step 4)

## Client/server alignment

The client and server never diverge on what a request means or where it lands.
Reviewers check all seven.

- **A1.** Every write answers with a 303 to the page that shows its result, and
  every redirect is a 303. No JSON write endpoints. A JS submit sends the same
  form data through one shared helper and follows the redirect in place.
  Offline, the write is queued and the page stays in place (see
  [offline](#writes)). — _construction_ (the descriptor builds the redirect, O8,
  step 4), _e2e_ (every write route, `desktop-nojs`)
- **A2.** The URL is the only navigational state: moves, cursor, Flash variant
  and independent sub-states. The hint is one: the `?hint=1` sub-state (A6).
  Client state may mirror the URL. Nothing the server reads may exist only in
  client state, or in an httpOnly cookie the client has to shadow (e.g. the hint
  count is server-rendered into props). — _e2e_ (the `desktop-nojs` project
  reaches every state by URL), _review_
- **A3.** Requests are self-contained. A write carries everything the server
  needs: for a solve, puzzle, moves, name, the Flash variant and a client-made
  id. The server verifies on its own terms, for example by replaying the moves.
  - It never reads a cookie to decide what a request means. — _construction_
    (write handlers take only the parsed request, step 4)
  - Cookies hold only identity, progress and the offline set. — _construction_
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
  never params. The function returns one sub-state at a time and the server
  evaluates it on every render, so a reloaded solved board shows the right
  state. Offline, the page evaluates it from its cached props plus the solve it
  just made. Whether a sub-state renders as a dialog is the component's choice
  ([decision 59](decisions.md#59-pages-have-sub-states-not-dialogs)). — _unit
  test_ (the state function, one test per sub-state and order), _review_
- **A7.** Redirect targets depend only on the request and static data, e.g. an
  action's `redirect(input)` → the solved-board URL, in `game/actions/`.
  Anything that depends on player or store state is derived at render time,
  never baked into the redirect. — _construction_ (`redirect(input)` takes only
  the parsed input, step 4)

## Offline

Offline, the player stays where they are. Pages are always the server's HTML;
the service worker caches them and queues writes, and never renders, redirects
or sets cookies (I5).

### Service worker

- **O1.** The offline set is a pure function in `game/` that picks the puzzle
  slugs to cache for a visit from the released puzzles and the progress cookie.
  It only ever holds released puzzles (I6). — _unit test_
- **O2.** Home and the pages in the offline set load and are interactive
  offline. — _e2e_ (offline, step 5)
- **O3.** A deploy doesn't break an open tab or a cached page. — _e2e_ (an old
  tab survives a deploy, step 5)

### Navigation

- **O4.** Navigation prefers the network. On failure or slowness, the cached
  copy is served if there is one. — _e2e_ (offline, step 5)
- **O5.** No cached copy, client navigation: the player stays on the current
  page and can either wait for the navigation to complete or go offline. — _e2e_
  (offline, step 5)
- **O6.** No cached copy, full page load (typed URL, reload, new tab): offline
  Home is served directly. — _e2e_ (offline, step 5)

### Offline Home

There is no dedicated offline page: offline Home is Home with an offline flag
and a return URL in the URL.

- **O7.** Offline Home shows which puzzles are playable offline and how many
  solves are waiting to sync, and once online offers the way back to where the
  player was. — _e2e_ (offline, step 5)

### Writes

- **O8.** Each write is declared once, and the server and the service worker
  both derive from that declaration which writes may be queued offline. —
  _construction_ (the allowlist is derived, step 4), _unit test_
- **O9.** Offline-capable writes always go through the one shared submit helper,
  not plain router form submits. — _lint_ (step 4)
- **O10.** A write that can't reach the server is queued, not lost: it survives
  a closed tab, the page stays where it is and switches to the outcome state in
  place. — _e2e_ (offline, step 5)
- **O11.** Queued writes replay in order, and each takes effect exactly once,
  even if a response was lost. — _e2e_ (offline, step 5)
- **O12.** Cookies change only from the server's response on replay. The service
  worker has no signing key. — _lint_ (CD1: `server/` never reaches the service
  worker bundle)
- **O13.** After a sync, open pages learn of it, so "saved on this device"
  quietly becomes "saved". — _e2e_ (offline, step 5)

### Offline solution dialog

- **O14.** The offline solution dialog shows no computed stars, only
  placeholders, and "Saved on this device". Calls to action: "Next puzzle"
  (cached) and "More puzzles" (→ offline Home), no "See solutions". A player
  without a name gets the name form; the name is queued with the solve, replayed
  in order, and the dialog shows their local (pending) name. — _e2e_ (offline,
  step 5)

## Caching and prefetch

- **C1.** The edge cache holds shared store query results only: never HTML and
  never a player's own data. `/highscore` and the solutions pages add the
  viewer's own row or solutions with a direct store read. — _construction_ (the
  cache helper takes query results only, step 3), _review_ until then
- **C2.** A solve invalidates its puzzle's cached path groups, so the player
  sees their path at once. — _construction_ (invalidation lives in the one solve
  path, step 3), _review_ until then

## Solver

- **SV1.** The solver runs only in the browser, off the main thread, started by
  the page. No search on the server. Never in the service worker: it can't start
  workers, and a long solve there would block every fetch. — _lint_ (step 2:
  only the solver's worker entry imports it)
- **SV2.** The solver loads when a hint is requested or the editor opens, never
  as part of a page's initial JS. — _build check_ (step 2: the solver is its own
  chunk, not in the page entry), _review_
- **SV3.** The hint is always computed in the browser, online and offline, from
  the player's current position. The hint POST only records the spend: the
  server sets the hint-count cookie, and it's an offline-capable write. — _e2e_
  (`@js-only`, step 5)
- **SV4.** The hint allowance is one per puzzle, checked from the
  server-rendered hint count. It's trust-based, because the solver is public
  code anyway. On replay, a spend over the allowance is rejected and dropped
  quietly. — _e2e_ (`@js-only`)
- **SV5.** The solver has a state budget, lower offline and on low-end devices.
  Positions over it say "No hint available from here". — _unit test_ (budget
  selection)
- **SV6.** Without JS there are no hints: the hint control is hidden or shows a
  quiet "Hints need JavaScript". — _e2e_ (`desktop-nojs`)
- **SV7.** The editor solves in the same browser worker, by messages. There is
  no solve endpoint and no streamed solve. — _lint_ (step 2: only the solver's
  worker entry imports it)

## Toolchain

- **TC1.** `fmt:check`, `lint`, `typecheck` and `test` pass in CI. — _ci_
- **TC2.** The Astro dev log directory stays gitignored: it dumps the whole
  environment, tokens included, and agents don't share it. — _ci_ (step 2: the
  directory is reported ignored)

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
  — _lint_
- **CD2.** Imports across folders use the `#/` alias, in two sorted groups:
  third-party, then project. — _lint_
- **CD3.** No import cycles. — _lint_
- **CD4.** Complexity stays within the linter's defaults. A file over a limit is
  grandfathered by name; the limit is never raised. — _lint_
- **CD5.** `src/` file names are kebab-case. — _lint_
- **CD6.** `components/`, `layouts/` and `islands/` files have one runtime
  export, named after the file. — _lint_
- **CD7.** Every lint disable in `src/` carries a reason. — _lint_

## Tests

### Unit tests

- **UT1.** One scenario per test: arrange, act, one assert, last. — _lint_
- **UT2.** A `*_test.ts` holds only imports and top-level `test(...)` calls:
  zero fixtures, zero helpers, boards as literals. It imports only the test
  framework, the assertion library and the module under test, which it must
  import. — _lint_
- **UT3.** No type assertions and no non-null assertions in tests. Source
  functions take narrow generic contracts (`<T extends Pick<Board, "walls">>`),
  so a test arranges only what it exercises. — _lint_
- **UT4.** No mocks, no component tests. — _lint_
- **UT5.** Every `src/game/` module with runtime exports has a sibling
  `_test.ts`. — _lint_
- **UT6.** `src/game/**` has 100% line and function coverage per file. —
  _coverage gate_
- **UT7.** No negative assertions ("X never happens"): they pass for the wrong
  reasons. Checks state the positive equality instead, and a rule that can't is
  held by review, not by tests. — _review_

### E2E tests

- **ET1.** Page tests (`src/pages/**/_e2e/`) stay on one page: one `goto`,
  expects only at the end. Journeys (`e2e/*-journey_test.ts`) span pages and
  don't repeat page tests. — _lint_, _review_
- **ET2.** Locators are role and label only, so accessibility is tested through
  e2e ([decision 57](decisions.md#57-e2e-matrix-and-accessibility-through-e2e)).
  — _lint_
- **ET3.** Every e2e test runs on mobile with JS and on desktop without JS,
  unless tagged `@js-only`, `@desktop-only`, `@mobile-only` or `@nojs-only`. —
  _e2e_ (config), _review_ (tags)
- **ET4.** No mocks in e2e (going offline is fine). — _lint_
- **ET5.** A change runs the nearest page tests of each affected route plus
  every journey. — _ci_ (`select-e2e`, step 2; unclassified files fail)
- **ET6.** Tests share the database: assert deltas, never absolute aggregates.
  Page objects are thin query wrappers with no assertions. — _review_

## Previews and e2e

- **PV1.** Every branch gets its own preview with its own store (S1). Cron
  triggers and routes target production only. — _ci_ (step 2)
- **PV2.** The e2e reset wipes a preview's store, only behind the e2e secret,
  and refuses outside a preview. — _e2e_ (step 2)
- **PV3.** E2E suites are duplicated per app
  ([decision 53](decisions.md#53-e2e-suites-are-duplicated-per-app)). `web/`'s
  copy runs against the preview; `deno/` keeps its own suite. Ported tests are
  copied as they are; deliberate differences are listed in
  [parity.md](parity.md#deliberate-test-differences). — _review_
- **PV4.** JS and CSS stay within the [mission's budgets](mission.md), and no
  `var(--…)` is left unresolved. — _build check_ (step 2; the service worker's
  cost, step 5)

## Authoring tool

The puzzle authoring tool is a set of dev-only pages in the new app.

- **AU1.** The authoring pages and integration are excluded from production
  builds. — _build check_ (step 4: the production route list equals the public
  route list)
