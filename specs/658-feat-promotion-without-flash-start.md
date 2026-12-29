# The new app has no Flash start

Flash goes entirely from `web/` (decision 95). This is the PR where promotion
stops generating a Flash start and nothing in `web/` reads `flashStart`.

## Approach

- Promoting a puzzle writes `mediumStart`/`easyStart` only. The Flash start
  generator is gone.
- The parser still accepts puzzle files that carry `flashStart` (the bundled
  files come from `deno/static/puzzles`) and ignores it. The formatter never
  writes it.
- An old `?variant=flash` puzzle link still lands on the puzzle, at its
  authored level and without its moves. It no longer needs `flashStart`.
- Levels: the Flash-to-level mapping goes. A solve stored without a level
  counts at the puzzle's authored level, as full solves already did.

## Non-goals

- The solutions pages' Flash list, tab and replay (own PR).
- The stored `flash` columns, `flash` fields and pass-throughs (later PR).
- `deno/`, including `flashStart` in its puzzle files.
