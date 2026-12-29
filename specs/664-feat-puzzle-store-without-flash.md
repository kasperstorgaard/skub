# The puzzle store holds no Flash

Intent: the second of three PRs that take the stored `flash` columns out of the
new app, one store each (after #663, the high score store). This one is the
puzzle store.

- A new last migration deletes the Flash solutions, then drops `solution.flash`
  and rebuilds the unique index on (player, level, path) without it.
- The store, `levels.ts` (`getStoredLevels` goes), `server/puzzles.ts`
  (`authoredLevelOf`) and the puzzle pages stop knowing Flash;
  `readOwnFlashPaths` is deleted.
- Rows already delivered to the player and high score stores stay there until
  their own migrations.

Next: the player store with the game code.

Non-goals: the player store, the high score store, `game/`.
