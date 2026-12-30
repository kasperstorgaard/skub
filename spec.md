# The solutions page shows each Pathfinder's region

## Problem

A path can have a Pathfinder in each of three regions, but the solutions page
and the replay mark them all with the same world globe, so they can't be told
apart.

## Approach

A solve's mark there shows the region stored on that solve, the viewer's own
included. A solve with none keeps the world globe.

## Non-goals

No change to the claim, to how a region is assigned or to the grouping by path,
no region names as text, legend or filter, and no change to the high score,
stats, celebration or cards.
