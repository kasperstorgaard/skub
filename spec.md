# The editor shows the board's shortest solution

Second slice of the editor port (rollout step 4.6): the parity row **Difficulty
badge**.

## Problem

A player building a board on the new app can't tell whether it can be solved or
how hard it is. On Deno the badge beside the name shows the shortest solution's
length, kept live as the board changes.

## Approach

- `POST /api/solve` and the streamed solve are removed by design: the editor
  solves in a Web Worker. The hint flow already has one (`solveInWorker`,
  lazy-loaded, not counted in the page's JS), so the editor reuses it. The
  client gains options: a timeout, a progress callback and the corpus keys.
- The badge looks and reads as on Deno: a bordered box top right of the heading
  with the count, `…` or the searched depth (blinking) while solving, `∅` when
  the budget ran out or the board is unsolvable, a warning icon when the board
  is refused, `—` before there is a count. Its title carries the state.
- Like Deno, the solve starts 2s after the last edit, skips boards without a
  puck and destination, shows validation errors, and writes the count onto the
  draft as `minMoves` (so it autosaves with the board). A draft that already has
  a count is not solved again.
- Owner's call: no in-corpus refusal. Deno refuses boards that already ship so
  the endpoint can't hand out a puzzle's solution; on next the solver runs in
  every player's browser and hints already ship it, so the refusal protects
  nothing. A remixed puzzle shows its count straight away.

- Owner's call: the badge shows minimum moves only, no difficulty label or tier.
  Deno's shows none either, so nothing is dropped.

## Non-goals (later slices)

- The solution overlay on the board and its Shift key. On Deno the count doubles
  as the overlay switch; here the badge is the count only.
- Play the draft, remix, submit (which needs the count).
