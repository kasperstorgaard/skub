# Old links land on a level

Levels stack item 10
([levels.md](docs/cloudflare-move/levels.md#the-level-is-in-the-url)).

## Problem

Links shared before levels name no level, and Flash links name a variant that
can no longer be picked.

## Approach

The puzzle page's GET answers an old link with a 303:

- Moves and no `?level=`: the moves are on the authored board, so the authored
  level is added and everything else kept.
- `?variant=flash`: the level its Flash board maps to (moves left after the
  Flash start: 7 or more is medium, fewer is easy, never hard), without the
  moves or other game state, since the boards differ. If the puzzle doesn't
  offer that level, the nearest offered level above it. Every released puzzle
  has all its lower starts (build check), so that is a fallback only.
- `?variant=flash` on a puzzle with no Flash start is ignored, as before: with
  moves, they are on the authored board.

The og-image draws the board at the URL's level, and the page's share tag
passes it on. The bare URL keeps the picker.

## Non-goals

- The solutions page, its Flash tab and Flash replays: they live on their own
  route and move with the level tabs (item 15).
- A Flash solve posted from a tab opened before Flash was removed is stored,
  and its landing redirects to the level board.
- Removing the puzzle page's remaining Flash handling.
