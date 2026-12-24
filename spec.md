# Progress at the top level

Levels stack item 7 ([levels.md](docs/cloudflare-move/levels.md)).

## Problem

Progress is one result per puzzle, but a puzzle now plays at three levels and a
solve is stored at its level (#482, #485). A player should see the stars at the
highest level they've solved, with that level; an easier solve must not replace
it.

## Approach

The store keeps stars and path claims per level. The progress cookie keeps its
two bytes per puzzle number: the best moves played at the top level solved
(after that level's start, matching scoring), and the score byte gains the level
in two spare bits next to the kinds and the rated bit. A solve at a higher level
replaces the result, at the same level it keeps the fewer moves and the better
solution's stars, and at a lower level it changes nothing. Flash has no level:
it stays out of best moves and its star stands alone until a full solve takes
its place.

The version is bumped, so devices rebuild from the store, where a solve with no
level counts at the puzzle's authored level. Pages read what they read today;
callers still pass the authored board's level, so nothing changes for players
until `?level=` reaches the page.

## Non-goals

- Showing the level next to the stars, and `?level=` in the URL (item 9).
- The history import (item 8); listings and high scores per level (items 15-17).
