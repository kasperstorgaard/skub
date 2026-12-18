# Port "Hints and Flash" (rollout step 4.2)

Hints move to the browser: the solver runs in a Web Worker, and the hint POST
only records the spend (decision 37). Flash keeps Deno's behaviour: on for the
puzzle for the day, and playable without JS. `web/` already has the solver
(`game/solver.ts`, and `game/solver-worker.ts` with no caller yet), the hint and
`flash_explained` cookies, and Flash solves stored and kept off the high score.
Missing: the Worker client, the hint and Flash UI, and the Flash cookie.

The hint e2e is written against Deno first (#392), as the rollout asks.

## Decisions

Three layers, each with one job:

- **Cookies say which mode is on:** Flash on for this puzzle today, and the hint
  used for this puzzle. They decide what the page offers and where it sends the
  player, never what a URL means.
- **`?hint=1` and `?flash=1` open the dialogs.** Each is a page sub-state
  (decision 59).
- **The board's state stays in the URL** (rule 4), under its own params:
  - The Flash variant: `?variant=flash`. This renames 4.1's `?flash=1`, which
    becomes the dialog. Decision 28 is amended: the variant moves to
    `?variant=flash`, and the server still never reads a cookie to decide what a
    URL or a solve means. A shared link, a second tab or an expired cookie still
    lands on the right board.
  - The hinted move: `?hint_move=<move>&hint_left=<n>`. The server renders the
    highlight and the moves left from the URL, so a reload or shared link shows
    the same hint without re-solving. `game/url.ts`'s old `hint` key goes.

How each one moves:

- **Flash on:** opening the bare puzzle URL (no moves, no variant) while the
  Flash cookie is set 303s to `?variant=flash`. Any URL with moves or a variant
  is left alone, so a Regular board link keeps its meaning with the cookie on.
  Turning Flash off clears the cookie and drops the param. The cookie is a
  per-puzzle flag (path-scoped, 24 h), added to the typed registry.
- **A hint:** "Get a hint" is a form POST to `/puzzles/[slug]/hint`. It sets the
  "hint used" cookie flag, then 303s to the same board with `?hint=1`, keeping
  the moves, cursor and variant. Setting a flag is idempotent: a repeated or
  replayed POST gets the same 303 (rule 4), and the dialog then shows "Hint
  used". Deno's 400 over the allowance goes (a deliberate difference). No limit
  in dev. On `?hint=1` the dialog runs the Worker on the board in the URL (the
  Flash board under `?variant=flash`) and replaces the URL with `hint_move` and
  `hint_left`. Loading `?hint=1` never posts.
- **The hint cookie becomes a flag,** not a count. Amends design.md (Solver),
  decision 37 and parity.md.
- **Hints need JS** (decision 37): the hint button is hidden without JS. A
  `?hint=1` reached without JS shows the dialog saying hints need JavaScript.
- **Flash works without JS,** as on Deno: the switch and the dialog's answers
  are forms that 303 back. Only the "you seem stuck" nudge needs JS.
- **The Worker budget:** 500k states on a coarse pointer (phones), 3M otherwise,
  stopped after 1.5 s (design.md, Solver; decision 51).
- **Deferred:**
  - Offline hints, the queued hint POST and the solver precache, to step 5. The
    hint POST is online-only until the outbox exists.
  - `hint_requested` and `flash_enabled` events, to step 6 (PostHog).

## Stack (bottom first)

Scores are rule 13 estimates (depth is gradual; width stays at most 1 while
`web/` is narrow). Each PR runs the risk-score skill when it opens.

1. **A hint is worked out in a Web Worker.** The worker client, started lazily
   only when a hint is asked for, never at hydration, with the budget and the
   1.5 s stop. A pure `game/hint.ts` turns the solver's answer into a hint: the
   first move, the moves left, an off-track flag (the hint still shows, as on
   Deno), and the "no hint from here" cases (no piece to move, a portal loop). Unit tests at full coverage. Proves the
   Worker builds into its own chunk under Astro and the Cloudflare adapter,
   works in `astro dev`, and stays outside the page JS budget. About 8.
2. **A hint is spent once.** `POST /puzzles/[slug]/hint` and its descriptor in
   `game/actions/`: the idempotent flag, the 303 keeping the board on every
   request, 405 for GET. `getPuzzleState` tells "hint available" from "hint
   used". About 4.
3. **A player gets a hint.** The hint button (hidden without JS) and the dialog
   ported from Deno with the smallest diff. The dialog runs the Worker and puts
   the move in the URL, and the board highlights it from the URL on the server.
   Copies #392's tests (`@js-only`). About 8.
4. **The Flash variant is `?variant=flash`.** A rename across 4.1's code, UI,
   e2e helpers and tests (`derivePlayState`, the solve descriptor and its hrefs,
   the name and celebration dialogs, `board.tsx`, `puzzle-root`, `e2e/helpers`,
   the page object, `api/e2e/solutions`). Amends decision 28, alignments 2 and
   3, the cookie lists in design.md and rollout.md, and parity.md. No behaviour
   change. About 4.
5. **Flash stays on for the day.** The Flash cookie, the redirect to
   `?variant=flash`, and the toolbar switch as a form that sets or clears it,
   working without JS. An e2e opens a Regular `?moves=` link with the cookie set
   and lands on the Regular board. Ticks and edits the "Solve with Flash" row.
   About 8.
6. **The Flash dialog explains Flash.** `?flash=1` opens the dialog ported from
   Deno; "Try it" and "Not now" are forms that set `flash_explained` (and Flash
   on, for "Try it") and 303. "Try it" lands on the bare puzzle with
   `?variant=flash` (a Flash board starts fresh); "Not now" goes back to the
   board in the request. Copies `flash_test.ts`. Edits and ticks the "Turn Flash
   on" row. About 8.
7. **Flash offers itself to a stuck player.** The nudge ported from Deno, with
   `isStuck` already in `game/flash.ts`. "Explained" comes from route props.
   About 4.

Each PR that ports a parity.md row edits and ticks it there. The first one that
touches parity.md also ticks "Passes on next" for Share image (#390).

## Non-goals

- Product changes. Flows stay as they are (decision 58), apart from the
  decisions above.
- Offline (step 5) and analytics (step 6).
