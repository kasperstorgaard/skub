# See solutions, for a player who already solved the puzzle

In `web/`, the only way to the solutions was the celebration dialog, shown right
after a solve. A player coming back to a puzzle they solved earlier (at any
level) had no way in; the Deno app offers it for any solved puzzle.

The puzzle page's call to action area is a set of conditional `nudge` slots, each
a secondary `Cta` set off by the divider. "Already has a solve of this puzzle"
becomes one more of those conditions: it renders a See solutions link, to the
solutions at the level being played, server-rendered and working without JS.

Non-goals: stars, Flash, the pioneer mark, the level picker.
