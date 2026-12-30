# The player store holds no Flash

Intent: the third PR of the stored-flash removal, after #663 (high score store)
and #664 (puzzle store). A new last migration deletes the player's Flash solves,
then drops `solve.flash`. Progress is computed from the rows, so nothing needs
rebuilding; a puzzle solved only in Flash loses its star.

The `game/` and cookie cleanup follows as its own PR.

Non-goals: `game/`, cookies, pages, docs.
