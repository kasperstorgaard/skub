# A puzzle shows your best stars

Item 2 of [stars.md](docs/cloudflare-move/stars.md).

A puzzle's result (cards, listings, profile and home stats) was the one at the
highest level solved, so a 1-star hard replaced a 2-star medium. It is now the
solve with the most stars at any level, with that solve's moves. On equal stars
the one with fewer moves, then the pioneer one.

- One pure function picks the result, for the cookie after a solve, the rebuild
  from the store and the merge of the two.
- The cookie stores the result's moves (a fifth byte per puzzle) instead of its
  level. Its version is bumped, so each device rebuilds once.
- Readers that need the highest level solved, or a perfected puzzle, read the
  best moves per level.

Non-goals: the high score's points, the best moves per level, what a star is.
