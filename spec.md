# One high score list

Item 1 of [stars.md](docs/cloudflare-move/stars.md), decision 89.

## Problem

Each level has its own high score, so a player collects points on all three, and
an easy solve ranks like a hard one.

## Approach

- `/highscore` is one list, weekly and all-time. An old `?level=` link shows it.
- A puzzle counts once per player, at the level with the most points; on equal
  points the higher level.
- All-time totals go back to one per player, rebuilt by a migration from each
  player's best per level, which stays the truth.
- Weekly reads each day's puzzle once and merges the levels in the pure core.

## Non-goals

- What a star is and is worth.
- Profile and home stats: they count the stars at the highest level solved,
  until item 2 makes them the best stars.
