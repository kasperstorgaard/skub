# An author tunes scoring in web/

## Problem

Scoring and calibration still run from `deno/`, the last part of rollout step
4's authoring flow that hasn't moved. After cleanup `deno/` is gone.

## Approach

Copy the corpus score report and the calibration check into `web/scripts/`, run
with `bun run`. They read the puzzles and candidates in `deno/`, as the
authoring pages do, and keep the same reports, so numbers from before and after
the move compare. Solves are cached by file content, in a gitignored
`web/scoring/`; a cache from the Deno scripts can be copied there. One
difference: Bun has no V8 heap cap, so the heavy boards that crashed the Deno
worker are now solved and scored.

The metric catalog is already in `web/`.

## Non-goals

- Re-weighting the composite or changing any report.
- The stored-score migration: a one-off for Deno KV.
- The behavioural analysis: an archived record of one investigation, whose
  conclusion is already in the calibration.
- Listing candidates: the `/candidates` page replaces it.
