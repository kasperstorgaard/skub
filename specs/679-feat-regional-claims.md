# A path's Pathfinder goes to the first in each region

## Problem

Pathfinder goes to the first players on a path anywhere in the world. A puzzle
is released at midnight UTC, so the race goes to whoever is awake then, and
Europe and Africa sleep through it.

## Approach

Run the same race once per region. There are three, by the clock: the Americas,
Europe and Africa, and Asia and Oceania, split by the UTC offset of the time
zone at a fixed January date. The region belongs to the solve: it comes from the
solve request and is stored with the solve, not on the player.

The solve also keeps the request's country and time zone, so the regions can be
redrawn later, down to country, without losing past solves. No city,
subdivision, coordinates or IP address is kept; the time zone can place a player
within part of a large country.

A claim made before regions counts in every region, so paths already found stay
closed and nothing is handed out retroactively. A solve with no region counts
every claim on the path. `PIONEER_PATH_LIMIT` now applies per region.

## Non-goals

No UI, copy, solutions page or analytics change, and no change to points or the
high score. Those come later.
