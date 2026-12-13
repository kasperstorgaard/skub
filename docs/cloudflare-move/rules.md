# Rules

My rules for building software, with Skub as the lens. Every PR is held to them.
The [mission](mission.md) says what Skub is for; [design.md](design.md)
describes how it is built and may change as long as it keeps these rules;
reasons live in [decisions.md](decisions.md).

## Leanings

Not rules, but the direction every choice leans.

- Build to the strengths of the modern web platform.
- Use Cloudflare's emerging strengths and tech.
- Be bold.

## The rules

Each rule says what it protects and what enforces it. Enforcement prefers, in
order: construction (types, API or layout make the violation impossible), lint
and typecheck, a build check stated as a positive equality, a test where
behaviour is the rule, review. An enforcer not built yet names its
[rollout](rollout.md) step.

1. **Performance first.** Budgets are numbers, and numbers are measured in CI.
   - Protects: the [budgets](mission.md#performance-budgets).
   - Enforced by: build checks on size (step 2), TTFB and solve measured before
     the switch (step 7).
2. **Works without JS. JS changes presentation, never outcome.** Every flow ends
   on the same URL and page with or without JS; the editor and hints are the
   exceptions.
   - Protects: players on slow devices, flaky networks and no-JS browsers.
   - Enforced by: every e2e test runs JS on (mobile) and JS off (desktop).
3. **Anonymous first.** No signup walls. Login only carries history across
   devices.
   - Protects: anyone can play and appear on the high score in seconds.
   - Enforced by: review.
4. **The server owns the truth.**
   - The URL is the state. Pages render from the URL, signed cookies and the
     puzzles shipped with the build; only the pages that show shared data read
     the store.
   - Cookies are set by the server. The offline write queue is the one
     client-side store.
   - Every write answers 303 to the page that shows its result, and is safe to
     replay.
   - Protects: one source of truth, so client, server and service worker never
     disagree, and a fast GET.
   - Enforced by: lint (no `localStorage`; only store-backed pages import the
     store, step 2), construction (writes take the parsed request and a
     client-made id, step 4), e2e over every write (step 4).
5. **Model state, not UI.** Each page has one pure state function; a dialog is
   just how a state renders. Params hold only what can't be derived from the
   game.
   - Protects: one state at a time, reloads and links that land right.
   - Enforced by: unit tests on the state functions, review
     ([decision 59](decisions.md#59-pages-have-sub-states-not-dialogs)).
6. **A pure core.** Game logic has no I/O and reads no env. Imports point
   inward: UI and server depend on the core, never the reverse.
   - Protects: one copy of the rules shared by server, islands and service
     worker.
   - Enforced by: lint (the layers table in
     [`web/CLAUDE.md`](../../web/CLAUDE.md)).
7. **Enforce by construction first.** Then lint, then build checks, then tests
   where behaviour is the rule, then review.
   - Protects: rules that can't be forgotten.
   - Enforced by: review of every new rule's enforcer.
8. **Tests prove behaviour, plainly.**
   - One behaviour per test: arrange inline, act, one assert last. No fixtures,
     no helpers, only the module under test.
   - No mocks, no component tests, no negative assertions.
   - The game core is fully covered.
   - Protects: tests that catch refactor bugs and pass for the right reasons.
   - Enforced by: lint and the coverage gate in `web/`.
9. **Grandfather, don't big-bang.** When a rule is added, or code is copied over
   in the port, today's violations are exempted by file and the list only
   shrinks. Never when building new: new code follows every rule.
   - Protects: no regressions from mass fixes.
   - Enforced by: review ([harness.md](harness.md#grandfathering)).
10. **Start minimal.** Build the barest version; ornament has to earn its place.
    - Protects: a clean product and a small bundle.
    - Enforced by: review.
11. **Let bad input throw.** No defensive guards for payloads no real client
    sends.
    - Protects: code that says what it means.
    - Enforced by: review.
12. **Nothing shipped is lost.** Players' data and released puzzles are never
    deleted or replaced.
    - Protects: players' history and links.
    - Enforced by: review; migrations back up first.
13. **Split aggressively; stay within the risk budget.** A change's scope is
    2^(1 + width + depth), each step 0 to 2: a trivial change in one place is 2,
    and every step in width or depth doubles it, up to 32 for a complex change
    all over the app. A PR's scope stays within the default budget of 8. Over
    budget, it splits, or the overrun is agreed up front and stated in the PR.
    - Width: 0 is a single place (one page with its sub-states), 1 is two or
      more pages, 2 is all over the app: the blast radius selects every test (a
      shared layout, global CSS, middleware), so only a trivial one fits the
      budget. While `web/` is narrow, runtime reach stops at 1 (decision 64).
    - Code no page uses yet takes its width from its reach instead: one module
      is 0, several in one layer is 1, several layers (`web/CLAUDE.md`, Layers)
      is 2. A diff with both takes the larger width.
    - Code copied from the Deno app with its tests passing is scored on its diff
      from the original, width and depth alike: production already proved the
      rest.
    - Depth: the highest of behaviour, UI complexity and server complexity, each
      0 (trivial), 1 (moderate) or 2 (complex), on a gradual scale: new code is
      not 2 by being new (examples in the risk-score skill). Read from the diff:
      e2e assertions changed, components and islands touched, handler, store or
      `server/` code touched. One page at full depth passes (8), as does a
      trivial change all over the app; a moderate one all over the app, or a
      complex one across several pages, doesn't (16).
    - The PR states its score; a separate scorer (Haiku, high effort) reads the
      diff independently and reports only the steps and the factors behind them.
      A script does the arithmetic, and the higher score counts.
    - On request, the scorer also scores a stack: the diff from its tip to
      `main`, scored like one change. Informational only; when a stack lands is
      my call.
    - The budget and the steps are provisional until the first port PRs
      calibrate them.
    - Width is the larger of runtime reach (pages) and code reach (how much code
      the diff touches); see decision 64.
    - Protects: review keeps pace with generation. I review every change with
      speed and confidence, because no change is produced faster than I can
      reason about it.
    - Enforced by: the scorer, with page width from `select-e2e` (step 2).
