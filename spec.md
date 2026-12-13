# Port "Hints and Flash" (rollout step 4.2)

Hints move to the browser: the solver runs in a Web Worker, and the hint POST
only records the spend (decision 37). Flash keeps Deno's behaviour: on for the
puzzle for the day, and playable without JS. `web/` already has the solver, the
hint and `flash_explained` cookies, and Flash solves stored and kept off the
high score. What's missing is the Worker, the hint and Flash UI, and the Flash
cookie.

The hint e2e is written against Deno first (#392), as the rollout asks.

## Decisions

- **The hint spend is a cookie only.** The per-puzzle hint count stays the
  cookie design.md describes (24 h, scoped to the puzzle path). The POST stores
  nothing in the store. The allowance is trust-based, since the solver runs in
  the browser. Hint analytics come back with PostHog in step 6.
- **The hinted move lives in the URL:** `?hint=1&move=<move>`. `?hint=1` is the
  dialog sub-state (decision 59). Once the Worker finds the move, the island
  replaces the URL with the move in it. The server renders the hinted move from
  the URL, so a reload or a shared link shows the same hint without re-solving.
  The old `hint` key in `game/url.ts` is renamed to `move` under `?hint=1`.
- **Flash on is a cookie; `?flash=1` is the Flash dialog.**
  - As on Deno, turning Flash on sets a per-puzzle cookie for the day, and the
    dialog's "Stays on for this puzzle today" stays true. The page renders the
    Flash start board from the cookie.
  - `?flash=1` becomes the Flash dialog sub-state, like `?hint=1`, not the
    variant. 4.1 used `?flash=1` as the variant (#369); this step moves the
    variant to the cookie.
  - Decision 28 still holds for solves: the solve form carries the variant as a
    hidden field from the rendered page. The server never reads the Flash cookie
    to decide what a solve was. That keeps the fix for a second tab or a
    back/forward restore pairing the wrong variant. Decision 28 gets a line
    saying so.
- **Flash works without JS,** as on Deno: the switch and the dialog's answers
  are forms that 303 back. Only the "you seem stuck" nudge needs JS.
- **Hints need JS** (decision 37): the hint control is hidden without JS.
- **Deferred:**
  - Offline hints and the queued hint POST, to step 5. The hint POST is
    online-only until the outbox exists.
  - `hint_requested` and `flash_enabled` events, to step 6 (PostHog).

## Stack (bottom first)

Scores are rule 13 estimates (depth is gradual; width stays at most 1 while
`web/` is narrow). Each PR runs the risk-score skill when it opens.

1. **A hint is worked out in a Web Worker.** The worker client: started lazily
   only when a hint is asked for, never at hydration. It posts the board and a
   state budget by device (design.md, Solver), and stops after 1.5 s. A pure
   `game/hint.ts` turns the solver's answer into a hint: the first move, the
   moves left, and the "no hint from here" cases (no piece to move, a portal
   loop, off track). Unit tests at full coverage. Proves the Worker builds into
   its own chunk under Astro and the Cloudflare adapter, works in `astro dev`,
   and stays outside the page JS budget. About 8 (the first Worker is the one
   new mechanism here).
2. **A hint spend is recorded.** `POST /puzzles/[slug]/hint` and a hint
   descriptor in `game/actions/`. Increments the hint cookie, 303s to `?hint=1`,
   and answers GET with 405. `getPuzzleState` reads the count to tell "hint
   available" from "hint used". No hint limit in dev. About 4.
3. **A player asks for a hint.** The hint button in the play controls, hidden
   without JS. The hint dialog ported from Deno with the smallest diff: on
   `?hint=1` it posts the spend through `submitForm()`, runs the Worker, and
   puts the move in the URL. The board highlights the move from the URL,
   rendered by the server. Copies #392's tests (`@js-only`). About 8.
4. **Flash is on for the day.** The Flash cookie, the page rendering the Flash
   start from it, and the solve form's hidden variant field in place of
   `?flash=1`. `?flash=1` becomes the dialog sub-state. Decision 28 gets its
   line. Ticks "Solve with Flash". About 8.
5. **A player turns Flash on or off.** The Flash dialog and toolbar switch
   ported from Deno, working without JS: forms that set or clear the cookie and
   `flash_explained`, then 303 back. Copies `flash_test.ts`. About 8.
6. **Flash offers itself to a stuck player.** The nudge ported from Deno, with
   `isStuck` already in `game/flash.ts`. "Explained" state comes from route
   props. About 4.

Each PR that ports a parity.md row ticks it there. The first one that touches
parity.md also ticks "Passes on next" for Share image (#390).

## Non-goals

- Product changes. Flows stay as they are (decision 58), apart from the
  decisions above.
- Offline (step 5) and analytics (step 6).
