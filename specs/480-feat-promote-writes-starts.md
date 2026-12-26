# Promote writes the level starts

Levels stack item 2 ([levels.md](docs/cloudflare-move/levels.md)).

## Problem

A puzzle offers its own level and every level below it. The lower levels start
further along an optimal solution, read from `mediumStart` and `easyStart` in
the front matter. Promote, ported in #478, writes only `flashStart`, so every
newly promoted puzzle would need its starts added by hand or by the backfill.

## Approach

When promote builds the puzzle, it also adds `generateStarts`: both starts cut
from the solver's first optimal solution, next to the `flashStart` it already
writes. A puzzle too short for a lower level gets no key for it. A board too
crowded for the solver ships without starts, and gets them by hand, as
`generateStarts` documents.

## Non-goals

- Picking or editing a start on the candidate page (levels item 3).
- The backfill of existing puzzles and the build check (levels item 4).
- Dropping `flashStart`: Deno reads it until cleanup.
