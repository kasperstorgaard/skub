# A player's solves keep their level

Levels stack item 6b ([levels.md](docs/cloudflare-move/levels.md)).

## Problem

A solve is stored at its level in the PuzzleDO (#482), but the PlayerDO's copy
of it, which the progress cookie is rebuilt from, drops the level. Progress per
level can't be rebuilt from the store without it.

## Approach

The PlayerDO's solve rows get a nullable `level`, passed along when a solution
is delivered. Flash solves have none, and rows from before levels stay null;
the next item reads a null on a full solve as the authored board's level. The
progress cookie and `readProgress` are unchanged.

## Non-goals

- The progress cookie's per-level encoding and `getProgress` (item 7).
- Backfilling old rows.
