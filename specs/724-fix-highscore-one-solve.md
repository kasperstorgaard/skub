# The high score counts one solve per puzzle

## Problem

A level's points in the high score were its best stars and its pioneer, taken
from one solve or two. A 1-star Pathfinder solve and a 2-star solve counted 150,
though neither scores more than 100. The import's score check expected the same
combination and reported scores as lower that no single solve reaches.

## Approach

Both rankings keep the better single solve: more points, then the one with the
Pathfinder, which is the order of the stored rank. The all-time store replaces a
player's row only with a higher rank, the weekly one picks the highest-ranked
solve, and the import's check expects the best of the old app's score and each
imported solve.

## Non-goals

- How cards, the profile, Home stats and the solutions page combine a player's
  results.
- Recomputing rows already combined in production.
