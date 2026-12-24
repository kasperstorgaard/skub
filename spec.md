# A solve is stored at its level

Levels stack item 9, part 2 ([levels.md](docs/cloudflare-move/levels.md)). Part
1 let a level board play and held its solves back; this stores them.

## Problem

A solve on a level board was checked but not recorded, because the store would
have scored it as a full solve of the authored board and handed out stars never
earned. The celebration also showed the stars of the player's top level, not the
board's.

## Approach

The page POST scores and stores a solve at the level it was played: the URL's,
when the puzzle has that level's start, else the authored board's. The store
already takes the whole moves with the level and cuts the start off for scoring
and path claims, so a level solve's `perfect` and `first` are at its level.
`withSolveResult` folds it into the cookie at that level: a higher level
replaces the result, the same level keeps the fewer moves, a lower one changes
nothing. Autosave, the queued solve and the celebration's save offer work on
level boards again.

A player sees one result per puzzle (decision 70), so every board shows the top
level's stars and best from the cookie; the page reads nothing from the store.
The save offer follows what the solve would change: a board above the top level
offers it (a higher level replaces the result), one at the top level offers it
while the result lacks the star, and one below offers it too, so no-JS stores
what autosave stores: per-level high scores count below-top solves. The post is
idempotent, and `withSolveResult` leaves the shown result as it is. Below the
top level the cookie can't say a solve is saved, so the stored solve's landing
carries `?saved=1` (from the page POST, so JS autosave gets it too), and a
`saved` board offers no save. Reset drops it, a new move rebuilds the URL
without it (a new position is a new solve), and undo and redo, which change only
the cursor, keep it: a stale `saved` on an unsolved position is harmless.

Only an authored-level solve feeds the skill assessment: a lower level plays the
end of the puzzle, as Flash does.

## Non-goals

- The Flash switch landing on a level and the Flash-to-level mapping (part 3).
- The picker, old-link redirects, the level label and Flash's removal.
