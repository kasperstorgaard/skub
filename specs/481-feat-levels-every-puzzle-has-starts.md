# Every puzzle has its starts

Levels stack item 4 ([levels.md](docs/cloudflare-move/levels.md)).

## Problem

A puzzle offers its own level and every level below it, played from
`mediumStart` and `easyStart` in the front matter. Promote writes them for new
puzzles, but the released corpus has only `flashStart`, and puzzles promoted
through the Deno tool will keep arriving without them.

## Approach

A backfill script adds each missing start with `generateStarts`. It is additive
and idempotent: an existing start is never touched, nothing else in the file
changes, and it can be rerun after any batch. A board too crowded for the solver
is skipped and reported, to be given its starts by hand. Its output on the corpus
is committed here.

A build check states that every released puzzle has exactly the starts its
`minMoves` calls for, none missing and none extra, with the right length. It runs
in `bun run check` and in CI. It checks presence and length only; confirming each
start is cut from an optimal solution would take a solve per puzzle, and promote
and the backfill generate them that way.

## Non-goals

- Picking or editing a start on the candidate page (levels item 3, deferred).
- Dropping `flashStart`: Deno reads it until cleanup.
- Walking short puzzles back to a hard level.
