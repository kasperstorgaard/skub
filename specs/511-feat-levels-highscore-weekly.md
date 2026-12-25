# This week's high score counts one level

Levels stack item 16 (`docs/cloudflare-move/levels.md`), the weekly half.

## Problem

The week's high score takes a player's best solve on each daily whatever level
it was played at, so a quick easy solve and a full hard one compete on one board.

## Approach

- The weekly ranking reads each daily's best solves at one level.
- A solve stored without a level counts at the puzzle's authored level. A Flash
  solve counts at the level its moves left map to (easy or medium), as levels.md
  says under "History is sorted by moves left".
- `/highscore` defaults to hard. It reads `?level=` so each weekly board is
  reachable, with no control for it yet.

## Non-goals

- All-time totals per level: they need a change to stored rankings, and follow.
- The level row on `/highscore` (item 17).
- The solutions pages (item 15).
