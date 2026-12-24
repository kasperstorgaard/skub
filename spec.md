# A level board plays

Levels stack item 9, part 1 ([levels.md](docs/cloudflare-move/levels.md)). Item
9 is too big for one PR (risk 16, budget 8), so it is three parts: the board
plays (this PR), a solve is stored at its level, and the Flash switch lands on a
level.

## Problem

A puzzle has lower levels with their own starts (`mediumStart`, `easyStart`),
but the page only knows Flash's start. Nothing can play a level board yet.

## Approach

`?level=easy|medium|hard` on the puzzle URL starts the board after that level's
start, the way `?variant=flash` does after Flash's: the play state, the shortest
path from the start and the moves animation all follow it. The level survives
moves, undo, redo, reset and active-piece links, and rides along on the hint and
solve posts, the name and celebration forms and the queued solve's post address.
A level that is the authored board, or that the puzzle has no start for, plays
as authored; Flash wins over a level. Nothing links to `?level=` yet.

A solve on a level board keeps the level's start in front of the moves, like
Flash's, so the store sees a full solve of the authored board and stores it at
the authored level with the whole path. That is a correct result with no change
to the store, scoring or progress cookie; part 2 replaces it with a solve scored
and stored at the URL's level.

## Non-goals

- Scoring or storing a solve at its level, and the queued solve carrying the
  level in its payload (part 2).
- The Flash switch landing on a level, and the Flash-to-level mapping (part 3).
- The picker, old-link redirects, the level label and Flash's removal (items 10
  to 12).

Undo and redo change only the cursor: they keep every other part of the URL
(`?variant=flash`, `?level=`, any other param), and clear a hint, which belongs
to one position. This also stops undo dropping Flash's variant.
