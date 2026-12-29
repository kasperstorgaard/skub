# A solve no longer reads back stars nothing uses

A solve also returned the player's best stars on the puzzle, for the progress
cookie. The cookie now records the solve's own stars, so that field, the query
behind it and `withEarned` have no readers and are removed.

Nothing a player sees changes.
