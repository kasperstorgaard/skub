# Port "Solutions and high score" (rollout step 4.3)

The puzzle page's "See solutions" link 404s on `web/` today, and there is no
high score page. Most of the store side exists: the HighscoreDO has `readTop`
and `readRank`, PuzzleDO solution rows carry stars, `claimed`, `path` and the
move count, and `game/` has `getPathGroups`, `getHighscore`, `getPastScore` and
`getWeekPuzzleNumbers`. Missing: the read queries, the pages, a replay board and
caching for the shared reads.

The uncovered flows get their e2e against Deno first (#406: the weekly high
score and replaying a solution), as the rollout asks.

## Decisions

- **Flows stay as they are** (decision 58), with the choices below.
- **The replay URL** stays Deno's: `/puzzles/[slug]/solutions/[solutionId]` 303s
  to add `?moves=` (and `?variant=flash` for a Flash solve), and the replay
  steps are links. The 303 is a read redirect, not a write; parity.md says so.
- **The Flash tab is `?variant=flash`,** the same word as the board, replacing
  Deno's `?tab=flash`. The celebration's "See solutions" link changes with it.
  The later difficulty plan (#405) renames both to `?level=` in one step.
- **What the high score counts:** as on Deno, each player's best solve per
  puzzle, with Flash folded into "Solved". Weekly covers the released dailies of
  the week (Monday to Sunday); all-time is the HighscoreDO's existing table.
- **The viewer's own row:**
  - All time: from the progress cookie, unranked, as on Deno. `readRank` is a
    later upgrade.
  - Weekly: the real rank when past the top 50, from the full weekly list.
- **Names:** the weekly list reads the name on the solution rows (no extra hop);
  all time reads `player.name`, as built.
- **Caching:** shared reads get an edge cache in this step, each in its own PR.
  - The whole weekly ranking and the all-time top 50, for 30–60 s, via the Cache
    API. Query results only, never HTML, never keyed on cookies.
  - A solve clears its puzzle's cached path groups (in that colo).
  - Cache keys carry the variant from the start (`solutions:<slug>:<variant>`),
    so #405's levels only change the key's value.
  - First check that the Cache API works on the `*.workers.dev` previews. If it
    doesn't, the cache PRs test only what they can there and say so.
- **One hop per page:** the solutions list is one PuzzleDO method returning the
  path groups, their players and the viewer's solves, not one query per path.
  Plain SQL only (decision 65).
- **No pagination:** Deno shows a fixed 50 rows and 6 paths.
- **Kept open for #405:** the weekly merge is a pure function over per-day lists
  in `game/`, so a level becomes a parameter. The high score's breakdown list
  lives in one place.

## Stack (bottom first)

Scores are rule 13 estimates (depth is gradual; width stays at most 1 while
`web/` is narrow). Each PR runs the risk-score skill when it opens.

1. **The weekly high score is computed.** A PuzzleDO read of each player's best
   solve on a puzzle, and a pure `game/` merge of a week's lists into a ranking.
   Unit tests, plus a few scenario tests on `bun:sqlite`. No page. About 8.
2. **A player sees the high score.** `GET /highscore` (`?period=all`): the
   period switch as links (a small `pill-switch` component), the rows, the
   viewer's row, "50 pts per star" copy. No island. Copies `highscore_test.ts`
   and #406's weekly test; ticks both rows. About 8.
3. **Shared high score reads are edge-cached.** A small `server/` cache helper
   (query results only) used for the weekly ranking and the all-time top 50.
   About 8.
4. **A player sees a puzzle's solutions.** One PuzzleDO read for the list, then
   `GET /puzzles/[slug]/solutions` (`?variant=flash`): six paths, up to five
   players each, the viewer's own path, the rating nudge. "See solutions" stops
   404ing. Copies `solutions_test.ts` and the held Flash-tab scenario. About 8.
5. **A player watches a solution.** `GET /puzzles/[slug]/solutions/[id]` with
   the 303, the replay board with steps as links (no JS), and the replay
   animation ported from Deno's board with the smallest diff. Copies #406's
   replay test. About 8; if the board is large, split by goal (a replay that
   renders, then a replay that animates).
6. **A solve refreshes its puzzle's solutions.** The solutions list is cached,
   and the solve route clears the entry. About 4.

The new-user and returning-user journeys also pass through home (4.4), so they
come over with that flow. Each PR that ports a parity.md row ticks it there.

## Non-goals

- Product changes beyond the decisions above (decision 58).
- Per-level boards and level tabs: those are #405, after the port's flows.
- The feedback dialog on the high score page (step 7).
