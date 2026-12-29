# Nobody can play Flash

Levels replaced Flash, and no page or link leads to Flash play any more, yet the
code for playing, hinting and saving under `?variant=flash` still ran through
the app, and a hand-made or stale POST could still record a Flash solve.

## Approach

- Remove the play path. The variant is ignored by writes, so the level rules
  apply to such a POST.
- A stored Flash solve's replay gets its opening board from the page, not from
  the play state.

## Non-goals

- History: stored Flash solves, the Flash star, their replay, the redirects from
  old links.
- `flashStart` on puzzles.
- The Deno app.
