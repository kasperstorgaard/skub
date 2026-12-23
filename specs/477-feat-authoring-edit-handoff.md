# An author takes a candidate into the editor and back

PR 3 of the authoring port (decision 19), after rating and tagging.

## Problem

The authoring loop is candidate, editor, candidate: an author takes a board
into the editor to rework it, then sends it back to review. Only the Deno app
does both.

## Approach

- Edit: the candidate page gets an Edit button that takes the board into the
  editor as the draft, name and move count kept (a remix strips both). It posts
  the draft markdown to the editor's existing autosave endpoint, which stores it
  and answers 303 to the editor, so no new store and no new route.
- Review: the editor shows a dev-only Review button, a form posting the
  current draft to `POST /candidates/review`, injected in dev only and 404 in
  production like the other authoring pages. Posting the draft rather than
  reading the stored one means autosave can't be a step behind, and
  `authoring/` stays off `db/`.
- The route picks the entry with a pure `identify`: an unchanged corpus board
  keeps its name and source, an unchanged stored candidate keeps its own, a
  changed board forks to the next variant, an unnamed or unmatched one gets the
  next candidate number. It then analyses the board when the stored analysis is
  stale, merges it onto the stored entry (feedback, date and provenance
  survive), writes the file through the bridge and answers 303 to the
  candidate. A board that won't solve answers 400 with a readable message.
- The pure parts (`identify`, `nextVariant`, `numberedCandidate`, the stale
  check and the merge) live in `game/` with tests; the solve and the file I/O
  stay in `authoring/`.

## Non-goals

Promote, the scoring scripts and the "Watch again" block stay later PRs.
