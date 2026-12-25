# The all-time high score counts one level

Levels stack item 16 (`docs/cloudflare-move/levels.md`), the all-time half.

## Problem

The all-time total takes a player's best solve on each puzzle whatever level it
was played at, so easy and hard solves add up on one board.

## Approach

- The HighscoreDO keeps a player's best stars per puzzle and level, and totals
  per level. A level's board ranks only its own totals.
- A solve without a level is placed as on the weekly board: at the authored
  level, or for Flash at the level its moves left map to.
- Existing rows are copied to their level by a one-time migration. The old
  table and totals are left as they are (rule 12).
- `/highscore?period=all` reads `?level=`, hard by default.
- The viewer's row past the top comes from the store: the progress cookie only
  holds each puzzle's top level, so it can't give a level's total.

## Limits

An existing row is a player's best across levels and doesn't say which, so a
solve made at a lower level before this change is counted at the authored one.
The new app has no real players yet, and the import delivers solves with their
levels. The PuzzleDO records keep every solve at its level.

## Non-goals

- The level row on `/highscore` (item 17).
- Rebuilding the ranking from the PuzzleDO records.
