# A level below the top gives one star fewer

## Problem

The star cap was by the level's name: medium 2, easy 1 below the top. On an
8-move puzzle the top level is medium, so easy was capped at 1 though it is one
level below the top.

## Approach

`getSolveScore` caps by distance from the puzzle's top level: one level below,
perfect is 2 and otherwise 1; two below, 1. Only easy on a medium-top puzzle
moves (perfect 1 → 2). Points follow from stars. Docs and decision 96 record it.

## Non-goals

No migration (past stars stay as earned); the old app's imported stars, top-level
scoring and Pathfinder are unchanged.
