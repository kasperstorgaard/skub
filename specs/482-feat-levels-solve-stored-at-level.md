# A solve is stored at its level

Levels stack item 6 ([levels.md](docs/cloudflare-move/levels.md)).

## Problem

Scoring takes a level (#462), but the PuzzleDO still keys everything by path
alone: a path found at one level would stop the same path being claimed at
another, and a player's best stars span levels.

## Approach

A solve row gets a `level`. A solve is scored and its path claimed from the
moves after the level's start, and the claim is unique per (level, path); a
player's best stars are read at the level. Flash solves have no level, stay out
of path claims as before, and are told apart by it.

The migration can't know a puzzle's authored level, so rows from before levels
get it on the next solve of the puzzle. Callers still pass the authored board's
level, so nothing changes for players until `?level=` reaches the page.

## Non-goals

- The progress cookie's per-level encoding (item 7) and the history import
  (item 8).
- `?level=` in the URL (item 9); listings and high scores per level (items 15-17).
