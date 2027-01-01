# Hidden puzzles play by direct link

## Problem

A security pass flagged that `/puzzles/loke`, the hidden endgame puzzle, is
playable by anyone who knows the slug: the play routes check the release date,
not `hidden`.

## Approach

Working as intended, so document it and change no behaviour:

- `hidden` means "left out of listings". The tutorial and onboarding puzzles
  have it too, and everyone must be able to open them.
- The endgame reaches `loke` by a plain `/puzzles/loke` navigation, and the
  original endgame spec (`specs/196`) calls it accessible by direct link.
- The corpus is open source, so the board is public whatever the app does.

## Non-goals

- Gating `loke` on the player's progress. It would also break links to it and
  to its solutions for players who haven't earned it.
