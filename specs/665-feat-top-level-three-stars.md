# The top level gives three stars

## Problem

A perfect solve at a puzzle's top level earns 2 stars, the same as a perfect
solve on medium below it, so the top level's extra worth (200 points against
150 and 100) doesn't show in the stars. The last open item of
[stars.md](docs/cloudflare-move/stars.md).

## Approach

At the top level (hard, or medium/easy when that's the hardest the puzzle
offers): perfect earns 3 stars, within 1–2 moves of it 2, otherwise 1. Medium
below the top (perfect 2, else 1) and easy below the top (always 1) are
unchanged, and so is Pathfinder: its own mark, never among the stars.

- The score function gives the third star; the progress cookie holds it in a
  free bit, so a cookie written before still parses.
- Points stay 50 a star: 200 at most at the top level, 150 on medium, 100 on
  easy; the high score and the stats count stars from the same rule.
- `Stars` draws three, right to left, with the Pathfinder mark drawn last, on
  the left.
- Stars already stored keep their count; no migration. The Deno import still
  awards at most 2 stars, as stars.md says past stars stay as earned.

## Non-goals

- Recomputing past stars, or any store schema change.
