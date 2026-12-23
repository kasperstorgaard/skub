# An author rates and tags a candidate

PR 2 of the authoring port (decision 19), after the `/candidates` list.

## Problem

Rating a candidate, tagging its board and its routes, and watching its
solutions is the heart of the authoring loop, and only the Deno app does it.

## Approach

- `GET /candidates/[slug]`, injected and dev-only like the list: the board
  (the page's one island, replaying the route `?solution=N` picks), version
  arrows, the stored score readout, the solutions list and board or route
  character.
- Every write is a plain `<form method="post">` answering 303 back to the page,
  `?solution=N` kept, so no JS is needed (rules 2 and 4) and the single-island
  budget holds. Each half-star is a submit button; reasons and route tags are
  toggle buttons; the note has a Save button. Feedback is a full overwrite of
  rating, reasons and note; route tags merge one route's entry.
- The pure merge logic lives in `game/` with tests. The POST routes (workerd)
  read the candidate through the bridge, apply it, and PUT the whole file
  back; the bridge writes via `*.tmp.*` + rename, which the Vite watcher
  ignores, so dev doesn't reload.
- `authoring/` may now import `islands/` (the replay island).

## Non-goals

No re-analysis on read (a candidate without stored scoring says so), no
`/candidates/review`, edit, promote or scripts: later PRs. Corpus puzzles
without a candidate file 404.
