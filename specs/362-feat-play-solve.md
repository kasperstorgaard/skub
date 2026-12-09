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

Scores are rule 13 estimates. Each PR runs the risk-score skill when it opens.

1. **The cookie registry is typed.** `server/cookies.ts` becomes the typed
   registry: identity, progress, profile, consent, hint and `flash_explained`.
   The `flash` variant cookie goes, since the variant moves to `?flash=1`. Unit
   tests only.
2. **E2E can seed players and solutions.** Adds the preview-only `POST
   /api/e2e/users` and `POST /api/e2e/solutions`, refused outside previews and
   without the secret, plus the Playwright helpers that call them.
   `GET`/`DELETE /api/e2e/users/[userId]` come with the Profile flow.
3. **Every request knows its player.** `middleware.ts` resolves the player
   (decision 61) in this order:
   1. The signed session cookie.
   2. The legacy `auth_session` cookie.
   3. The legacy `user_id` cookie.
   4. Otherwise, a new player.

   It also rebuilds the progress and profile cookies when they are missing,
   clears stale cookies, and writes legacy cookies only for players who arrived
   with them. Logout comes with the Login flow. The PR scores **32** (width 2,
   depth 2), which is over budget by the owner's choice, and says so.
4. **Pages know their state.** `game/` gets `derivePlayState(url, puzzle)` and
   `getPuzzleState(url, player)`, with sub-states for play, name form, celebrate
   and error. Unit tests give 100% coverage.
5. **A puzzle page shows every state without JS.** `GET /puzzles/[slug]`
   renders what `getPuzzleState` returns:
   - A minimal layout and header.
   - The board rendered on the server, with each move a link.
   - The `?error=` view.
   - The name form.
   - The celebration (stars from the progress cookie, the second call to action
     from `game/celebration.ts`).
   - 404 for unknown or unreleased puzzles.

   Copies the no-JS portals test and the page object.
6. **A solve is recorded.** `POST /puzzles/[slug]` (form, 303 to the
   solved-board URL):
   - The solve descriptor in `game/actions/`. The request carries everything:
     the client-made id, the moves (replayed on the server), and the `?flash=1`
     variant (design.md alignment 3, rule 4).
   - `puzzle(slug).solve`.
   - The progress cookie.

   Adds the parity.md "Deliberate test differences" line for the new landing
   URL, and deletes the reload entry from `TODO.md`. Copies the no-JS solve and
   duplicate-solve tests.
7. **Solves without JS are saved by name.** The name sent with a solve goes to
   `setName` and the signed profile cookie when the player has none (names are
   permanent), so the next render celebrates. A named player's celebration
   without the viewed variant's star in the progress cookie shows a "Save solve"
   form in place of the stars until the solve is recorded (decision 66). Copies the naming test.
8. **Skill is assessed on a new solve.** `game/skill.ts` runs on a new solve,
   and the result is written with `patchProfile` and to the profile cookie.
9. **Moves play in the browser.** One island root that owns the signals, with
   moves applied through `replaceState`. The board, play controls and score badge
   are copied from Deno with as small a diff as possible. Also lands the
   island-root build check and the store-import lint. Scores about **16**, and
   says so. Copies the JS keyboard test.
10. **A solve saves itself.** `lib/submit-form.ts`, plus auto-post on solve
    through it, landing on the same solved-board state as without JS. Copies the
    celebration test and the JS duplicate-solve test.
11. **Play next.** Its e2e is written against Deno first, as a separate PR off
    `main` that can land any time. Then this PR renders the concrete link.

Each PR that ports a parity.md row ticks it there.

The new-user and returning-user journeys also visit home and the solutions list,
so they are copied with the Solutions (4.3) and Archive and home (4.4) flows.

## Non-goals

- Product changes. Flows stay as they are (decision 58).
- Porting `actions-panel` or `panel` (the sidebar is global links only).
