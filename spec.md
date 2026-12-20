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
  to add `?moves=`, and the replay steps are links. A Flash solve lands on
  `?variant=flash&moves=…`, with the moves after the Flash start. The 303 is a
  read redirect, not a write; parity.md says so. The back link goes to the
  solutions tab of the solve's variant.
- **The Flash tab is `?variant=flash`,** the same word as the board, replacing
  Deno's `?tab=flash`. The celebration's "See solutions" link changes with it.
  Old `?tab=flash` links fall back to the regular tab, and the bare solutions
  URL never reads the Flash cookie. The later difficulty plan (#405) renames
  both to `?level=` in one step.
- **What the high score counts:** as on Deno, each player's best solve per
  puzzle, with Flash folded into "Solved". Weekly covers the released dailies of
  the week (Monday to Sunday); all-time is the HighscoreDO's existing table.
- **The viewer's own row:**
  - All time: from the progress cookie, unranked, as on Deno: instant, and it
    doesn't lag the outbox. `readRank` is a later upgrade.
  - Weekly: the real rank when past the top 50, from the full weekly list.
- **Names:** the weekly list reads the name on the solution rows (no extra hop);
  all time reads `player.name`, as built.
- **Two reads for solutions, one shared:** the solutions list is two PuzzleDO
  methods called in parallel. The shared one (the path groups and their players)
  is cacheable. The viewer's own solves are a direct read, never cached, as
  design.md says. Neither queries per path. Plain SQL only (decision 65).
- **Path selection is pure:** the top six paths, up to five players each, the "+
  N more" count and the viewer's extra path come from a `game/` function with
  unit tests, reusing `getPathGroups`.
- **Flash paths** are grouped by the moves after the Flash start, as on Deno.
  The stored `path` includes the start, so the read strips it, with a test where
  two solves reach the same suffix by different openings.
- **The variant is one parameter:** the PuzzleDO and weekly reads take a variant
  and map it to the SQL predicate in one place, so #405's levels change a value,
  not signatures.
- **Caching:** shared reads get an edge cache in this step, each in its own PR.
  - The whole weekly ranking (so the viewer's real rank works past 50) and the
    all-time top 50, for 30–60 s, via the Cache API. Query results only, never
    HTML, never keyed on cookies. design.md's "top entries" changes to say the
    weekly list is cached whole, with its payload size and the TTL gap before a
    solve shows on the weekly page.
  - The shared solutions read is cached, and a solve clears `solutions:<slug>:*`
    for every variant (in that colo).
  - Cache keys carry the variant from the start (`solutions:<slug>:<variant>`,
    and the same slot on the high score keys), so #405's levels only change the
    key's value.
  - Checked: Cloudflare documents the Cache API as functional on custom domains
    (and `*.pages.dev`); `*.workers.dev` isn't promised. Previews run on
    workers.dev, so there only the read and the page are tested, not the cache
    hit; the helper falls back to a plain read. The TTL is 45 s.
- **No rating nudge yet:** Deno's nudge opens the feedback dialog, which comes
  with step 7. It's left out here and logged under parity.md's deliberate
  differences.
- **No pagination:** Deno shows a fixed 50 rows and 6 paths.
- **Kept open for #405:** the weekly merge stays a pure function over per-day
  lists, so a level becomes a parameter. The high score's breakdown list lives
  in one place.

## Stack (bottom first)

Scores are rule 13 estimates (depth is gradual; width stays at most 1 while
`web/` is narrow). Each PR runs the risk-score skill when it opens.

1. **The weekly high score is computed.** (merged, #409) A PuzzleDO read of each player's best
   solve on a puzzle, with the name on the row, merged over the week with the
   existing `getHighscore`, `getPastScore` and `getWeekPuzzleNumbers`; only the
   read and the name are new. Unit tests, plus a few scenario tests on
   `bun:sqlite`. No page. About 8.
2. **A player sees the high score.** (merged, #410) `GET /highscore` (`?period=all`): the
   period switch as links (this PR owns the small `pill-switch` component), the
   rows, the viewer's row, "50 pts per star" copy. No island. Copies
   `highscore_test.ts` and #406's weekly test; ticks both rows. About 8.
3. **Shared high score reads are edge-cached.** (this PR) A small `server/` cache helper
   (query results only) used for the weekly ranking and the all-time top 50.
   About 8.
4. **A player sees a puzzle's solutions.** The shared and viewer PuzzleDO reads
   and the pure path selection, then `GET /puzzles/[slug]/solutions`
   (`?variant=flash`): six paths, up to five players each, the viewer's own
   path. "See solutions" stops 404ing. Updates parity.md's `?tab=flash`, caching
   and nudge notes. Copies `solutions_test.ts` and the held Flash-tab scenario.
   About 8.
5. **A player watches a solution.** `GET /puzzles/[slug]/solutions/[id]` with
   the 303, the replay board with steps as links (no JS), and the back link.
   Copies #406's replay test. About 8.
6. **A replay animates.** The replay animation ported from Deno's board with the
   smallest diff. About 8.
7. **A solve refreshes its puzzle's solutions.** The shared solutions read is
   cached, and the solve route clears `solutions:<slug>:*` for every variant.
   About 8.

The new-user and returning-user journeys also pass through home (4.4), so they
come over with that flow. Each PR that ports a parity.md row ticks it there.

## Non-goals

- Product changes beyond the decisions above (decision 58).
- Per-level boards and level tabs: those are #405, after the port's flows.
- The feedback dialog and the rating nudge (step 7).
