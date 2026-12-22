# A player plays their draft

Third slice of the editor port (rollout step 4.6): the parity row **Play the
draft**.

## Problem

A player building a board on the new app can't try it. On Deno a Play button
saves the board and opens `/puzzles/preview`, where they play it like any
puzzle, with nothing submitted.

## Approach

- A Play form in the editor's board actions posts the board as markdown to
  `POST /puzzles/build/play`. It stores the draft (autosave may be pending) and
  answers 303 to `/puzzles/preview`.
- `GET /puzzles/preview` renders the stored draft as a puzzle (slug `preview`,
  number 0, "Preview" lead) through the puzzle page's own `PuzzleRoot` island,
  so there is one board. A `preview` prop turns off what a real puzzle does: no
  solve is saved, no hint, and an Edit link back to the editor takes the Flash
  slot's place.
- No draft stored: like Deno, the page throws.

## Non-goals

- The "Send it in" nudge under the preview board (the submit slice).
- Print panel and the actions panel (deprecated sidebar).
