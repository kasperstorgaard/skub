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
- The old `best` table and player totals stay, unread, until cleanup (rollout
  step 8).
- `/highscore?period=all` reads `?level=`, hard by default.
- The viewer's row past the top comes from the store: the progress cookie only
  holds each puzzle's top level, so it can't give a level's total.

## Non-goals

- Moving existing rows to the per-level tables: the new app has no real players
  yet, and the KV import writes the per-level rows (levels.md, item 8).
- The level row on `/highscore` (item 17).
