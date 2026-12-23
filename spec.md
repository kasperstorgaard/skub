# A level earns its own stars

Fifth of the levels stack ([levels.md](docs/cloudflare-move/levels.md), decision 67).

## Problem

Stars are scored against a puzzle's authored `minMoves`. At a lower level the
player starts further along an optimal solution, so perfect and first have to be
measured from that level's start, not the authored board's.

## Approach

- `getSolveScore` and `getPastScore` take a `Level`. Perfect is solving in the
  level's moves left (`getMovesLeft`, new in `levels.ts`); first is a new path
  within `FIRST_MAX_EXTRA_MOVES` of it. A solve's `moves` are those played at the
  level, after its start.
- `getScoreRank` is unchanged: it ranks kinds, and a level's stars are the same
  kinds. Old `flash` rows still rank below a solve.
- The `flash` kind and `ScoreSolve.flash` stay so history can be read, and the
  store still passes it until Flash goes (stack item 12). The store scores at the
  authored level, so behaviour is unchanged until the page plays levels (item 9).

## Non-goals

The store, `level` column, cookie, URLs and UI: later PRs in the stack.
