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
- `getStarts(minMoves, solution)` cuts the starts from any optimal solution, so
  the candidate page can offer a chosen one; `generateStarts` feeds it the
  solver's first.
- The parser and formatter carry `mediumStart` and `easyStart` front-matter keys
  like `flashStart`.

## Plan amendment

levels.md gains a stack item after "Promote writes the starts": **Authoring shows
and edits a puzzle's levels.** The candidate page (`/candidates/[slug]`, dev-only,
flow 8) gets a level switcher showing each start board; editing a start means
choosing which optimal solution it is cut from and previewing it. Always a
prefix of an optimal solution, so no solver check; it saves
`mediumStart`/`easyStart` to the candidate's front matter and promote keeps it.
About 4-8. Later items are renumbered, and "Starts live in front matter" notes
starts can be picked on the candidate page too.

## Non-goals

Promote, backfill, the build check, URLs, UI and the store: later PRs in the
stack. Nothing calls `levels.ts` yet.
