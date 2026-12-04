# Port "Play and solve" (rollout step 4.1)

The first flow on the new app. `web/` has the store and the cookie primitives,
but no pages, layout, islands, middleware, player identity, write handler or e2e
seeding, so most of this flow is foundation. It ships as a stack of PRs. Each PR
covers one goal and stays within the risk budget (rule 13).

## Decisions

- **A solve lands on the solved-board URL,** with JS and without JS
  (design.md alignment items 1 and 7). The celebration and the name form are
  derived from the board and the player on every render, never from params. The
  two copied tests that expect the solutions page get a line under parity.md's
  "Deliberate test differences". This also fixes the reload TODO.
- **E2E seeds through preview-only endpoints** (`/api/e2e/users`,
  `/api/e2e/solutions`), protected by `E2E_SECRET` as on Deno. Every later flow
  reuses them.
- **Identity lives in a global middleware from the start.** That PR is width 2
  and goes over the budget; the PR says so up front.
- **The island-root build check and the store-import lint** land in the PR with
  the first island.
- **Play next renders as a concrete `/puzzles/<slug>` link,** and the
  `/puzzles/recommended` redirect route is dropped. It's built in a later PR of
  this flow, with its e2e written first against Deno.
- **Deferred:**
  - The share image, as its own PR (e2e first).
  - Solve tracking, to step 6 (PostHog).
  - The puzzle page's tutorial nudge, to the Tutorial flow.
  - Everything offline (outbox, service worker, the descriptor's `offline` flag),
    to step 5. The solve descriptor is shaped so step 5 can add these.

## Stack (bottom first)

1. **The cookie registry is typed.** `server/cookies.ts` becomes the typed
   registry: identity, progress, profile, consent and hint. The Flash cookies go,
   since the variant moves to `?flash=1`. Unit tests only.
2. **E2E can seed players and solutions.** Adds the preview-only
   `/api/e2e/users` and `/api/e2e/solutions`, refused outside previews and
   without the secret, plus the Playwright helpers that call them.
3. **Every request knows its player.** `middleware.ts` resolves the player in
   this order:
   1. The signed session cookie.
   2. The legacy `auth_session` cookie.
   3. The legacy `user_id` cookie.
   4. Otherwise, a new player.

   It rebuilds the progress and profile cookies when they are missing
   (decision 61). The PR states that it is over budget.
4. **Pages know their state.** `game/` gets `derivePlayState(url, puzzle)` and
   `getPuzzleState(url, player)`, with sub-states for play, name form, celebrate
   and error. Unit tests give 100% coverage.
5. **A puzzle page plays without JS.** `GET /puzzles/[slug]`:
   - A minimal layout and header.
   - The board rendered on the server, with each move a link.
   - 404 for unknown or unreleased puzzles.
   - An invalid move 303s with `?error=`.

   Copies the no-JS portals test and the page object.
6. **A solve saves and the player is named.** `POST /puzzles/[slug]` (form, 303
   to the solved-board URL):
   - The solve descriptor in `game/actions/`.
   - `puzzle(slug).solve`.
   - `setName` on the first solve.
   - Skill assessment on a new solve.
   - The progress and score cookies.

   Copies the no-JS solve, naming and duplicate-solve tests, plus the no-JS
   parts of the two journeys.
7. **Moves play in the browser.** One island root that owns the signals, with
   moves applied through `replaceState`. The board, play controls and score badge
   are copied from Deno with as small a diff as possible. Also lands the
   island-root build check and the store-import lint. Copies the JS keyboard
   test.
8. **A solve saves itself and celebrates.** `lib/submit-form.ts`, auto-post on
   solve through it, and the celebration (stars from the progress cookie, second
   call to action from `game/celebration.ts`). Copies the celebration test, the
   JS duplicate-solve test and the journeys' solve step.
9. **Play next** (e2e first, on Deno).

Each PR that ports a parity.md row ticks it there.

## Non-goals

- Product changes. Flows stay as they are (decision 58).
- Porting `actions-panel` or `panel` (the sidebar is global links only).
