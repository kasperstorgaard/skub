# The high score store holds no Flash

Intent: the first of three PRs that take the stored `flash` columns out of the
new app (after #655, #656, #658), one store each. This one is the high score.

- A new last migration deletes the Flash-only bests, recomputes every player's
  totals from the bests that remain, drops `level_best.flash` and
  `player.flash`, and drops the unread legacy `best` and `total` tables.
- The store stops writing `flash` into a best.
- Old migrations stay as they ran.

Next: the puzzle store, then the player store with the game code.

Non-goals: the puzzle and player stores, `game/`; a high score rebuild beyond
what the bests can tell apart (the final import is a fresh one).
