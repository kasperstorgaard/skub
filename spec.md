# A puzzle knows its levels

First of the levels stack ([levels.md](docs/cloudflare-move/levels.md), decision 67).

## Problem

Easy, medium and hard are defined by moves left, but nothing in `web/` knows
which level a puzzle sits at, how far into an optimal solution each lower level
starts, or where to read those starts from.

## Approach

- `game/levels.ts`: the level of a `minMoves` (9+ hard, 7-8 medium, 6 or fewer
  easy), the levels a puzzle offers (its own and every one below), the start
  length of each lower level (easy leaves 6, medium leaves `min(8, minMoves - 2)`),
  and start generation as a prefix of one optimal solution, the way
  `generateFlashStart` does it.
- The parser and formatter carry `mediumStart` and `easyStart` front-matter keys
  like `flashStart`.

## Non-goals

Promote, backfill, the build check, URLs, UI and the store: later PRs in the
stack. Nothing calls `levels.ts` yet.
