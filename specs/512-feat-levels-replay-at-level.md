# A replay starts from its solve's level

Part of levels stack item 15 (`docs/cloudflare-move/levels.md`), at the bottom.

## Problem

A replay of an easy or medium solve plays the authored board with the level
start's moves included, and counts them all against the full puzzle's shortest.
The player who solved it never played those moves.

## Approach

- A replay starts from the level its solve was stored at, and counts only the
  moves after it, against that level's shortest.
- The replay URL names the level (`?level=…&moves=…`), like any board URL. A
  URL without the right one 303s to it.
- A row from before levels is the authored level's. A Flash solve replays from
  its Flash start, as before.

## Non-goals

- Level tabs on the solutions page: the next PR up.
- Naming the level on the replay.
