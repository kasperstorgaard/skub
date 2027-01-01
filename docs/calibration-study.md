# Calibration study: handoff

Branch `study/compare-picks`, last updated 2027-01-01. No PR.

**The calibration restarts from this study** (Kasper, 2026-12-30): the current
one is useless as it is. `CALIBRATION` and `compositeScore` are not re-weighted,
and they stay untouched in the code until something replaces them.

## Where it stands

- **Scoring how interesting a board is did not work** (2026-12-30 to
  2027-01-01). Planning depth, sameness, richness, moves that matter and
  Kasper's rule list all missed the bar; see "Results so far" and "The rule
  list". Kasper: his judgement is a feeling after playing, from one person, and
  he can hardly tell solutions apart at a glance. Don't add more measures
  against the same labels.
- **What did come out:** a weak-board filter (8+ moves and every optimal route
  5.5 or more on the six rules roughly halves the weak boards, "A pool without
  weak boards"), and a rough draft generator that Kasper finds promising
  ("Generated drafts").
- **The generator makes 3-star boards.** Kasper rated candidates 105 to 109 at 3
  to 3.5 ("all pretty promising") and the second batch, 110 to 114, at 2.5 to 3
  ("all a bit boring"). None weak, none good. What is missing is listed under
  "Generated drafts"; making it runnable by a small model waits on that.
- **Branch:** `main` is merged in (at `82fbfc7`); the study code sits on top.
- **Picks:** b001 is judged (31 lines: 30 pairs, 10 ties, about 20 decisive; one
  same-family pair: lilli-e vs lilli-d). b002 is queued, 30 pairs, none
  same-family, not picked yet.
- **Pairing:** from b003, batches never pair two edits of one board, including a
  shipped puzzle and the edits of the candidate it was promoted from (`lineage`
  in `deno/scripts/study/pairs.ts`).
- **Picking on a phone:** `deno/vite.config.ts` allows `.trycloudflare.com`.
  Start the `deno` service, then Scripts → Tunnel → Cloudflare, then open
  `/candidates/compare?batch=b002`. The URL has no password, so close the tunnel
  afterwards. A fresh checkout first needs
  `deno run -A scripts/generate-manifest.ts`.

## Study code (`web/scripts/study/`)

Run from `web/`. Outputs go to `web/scoring/study/` (gitignored).

| Script                                                                            | What it does                                                         |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `features.ts --feature=filler\|filler-v1\|openings`                               | per-board feature tables and top/bottom 4                            |
| `viz-steps.ts --metric=moves\|solutions\|matter` (`--budget`, `--rows`, `--refs`) | waveform PNG, one track per board                                    |
| `detours.ts`                                                                      | distinct routes vs detours by length, overlap examples               |
| `route-tags-report.ts`                                                            | the route-tag test: every comparison, per measure                    |
| `along-route-run.ts [--main] [--anchors]`                                         | richness and sameness along every stored route, cached per position  |
| `depth.ts --only=<slug,...>`                                                      | the dependency graph of each stored route: payoff spans, chain depth |
| `reorder-report.ts`                                                               | every order a stored route's moves can be played in, by brute force  |
| `graph-check.ts`                                                                  | the graph's order against `reorder-report.ts`                        |
| `rule-score-report.ts [--refs=p:carsten,...]`                                     | the rule list: fire rates, ratings, named boards                     |
| `generate-drafts.ts <seed> <seconds>`                                             | draft boards by hill climbing (rough)                                |

The base pieces are `stop-events.ts` (what stops each move), `pool.ts` and
`solve-worker.ts` (the compare-batch pool, with cached solves), `canonical.ts`
(solution enumeration from a position), `overlap.ts` (the detour rule),
`dependency.ts` (the graph), `reorder.ts` (brute-force orders), `route-tags.ts`
(route kinds and the sign test) and `rule-score.ts` (the rule list).

## What we learned (2026-12-26)

- **Filler (feature 1) failed as a quality proxy.** Short or forced moves catch
  interesting mid-move blocks, and wall/edge stops catch mazes, which are the
  puzzle. Kasper: "mazes are special"; "you can have boring solutions with zero
  filler". It's kept for the pick test, with no further tuning.
- **Opening share (feature 2)** barely separates boards: 78% have a real
  decision at step 1. It was superseded by the framing below.
- **The new framing is possibilities along the solution:** from each position on
  the solution, count every solution, not only optimal ones.
  - Count only non-useless moves: canonical move sets with detours removed.
  - A hard solution has possibilities along every part of it.
  - The worst have no other route at all, or tons of minimal detour variations
    (easy).
  - The best have distinct routes at optimal or near-optimal length. Many
    distinct longer routes are fine as long as they don't crowd near-optimal.
- **Budget:** prefer 2 × moves left from each position. Double minMoves mostly
  hits the search cap, and late steps lose their meaning.
- **Detour rule (proposed):** a solution is a variation if it contains more than
  2/3 of an already counted, shorter or equal route's (piece, landing cell)
  pairs. Otherwise it's its own route, ugly or pretty. Comparing against optimal
  solutions only lets long wandering pass.

## Plan (2026-12-30)

The ruler is the route tags: they say "this route is boring, that one is
interesting" on the same board, so board quality and length are held equal.
Head-to-head picks are the whole-board check at the end; about 20 decisive picks
can't choose between settings. The v5 composite is the thing being replaced: it
is 14 against 14 on boring vs interesting.

Rule for every step: fix the definition on examples first, then test it once.
Don't let a test choose between settings.

### The model

**Two layers.** Only the first one decides what a solution is.

1. **Canonical identity, strict.** A solution is a dependency graph: each move a
   node, with two kinds of edge.
   - **Enables:** a puts the piece that stops b in place, a moves a piece out of
     b's path (any earlier move of that piece, not only its last), or a is the
     same piece's previous move.
   - **Must precede:** b would block a's path or change where a stops if it came
     first.

   The same moves in another order are one solution only when no edge joins
   them, so x-then-y and y-then-x fold only when they don't touch. Blocker
   identity stays: A6→E6 and H6→E6 are two solutions. The sorted
   `getCanonicalMoveKey` merges slightly more: it also folds two orders where
   the order changes what stops what. A mistake here silently deletes real
   solutions, so nothing else belongs in this layer.
2. **Grouping, measured, never deleting.** Samey vs distinct is a similarity
   between solutions that exist. It decides what counts as a variation of a
   route, never removes one. Interchangeable blockers, overlap thresholds and
   the route key all live here. A mistake shows up as a wrong count, which
   labels can catch.

**Three measures**, all read from the graphs:

- **Planning depth:** how far ahead a player must look to choose. Kasper
  (2026-12-29): the challenge comes from picking options one after another, not
  only from finding the next waypoint by ruling out impossible positions.
- **Sameness:** variations per route at +0 and +1. Kasper: 4+ very similar
  solutions is generally bad, typically on high-blocker boards. Richness doesn't
  punish these (they fold into one route) and planning depth doesn't see them
  (interchangeable blockers can still be long setups), so it needs its own
  negative.
- **Richness:** how many distinct routes a position has (+0..+3).

Planning depth is the quality axis and richness the flavour: one brilliant route
or many good ones.

|                   | Short span (waypoint by waypoint)                                          | Long span (needs a plan)                               |
| ----------------- | -------------------------------------------------------------------------- | ------------------------------------------------------ |
| **Low richness**  | Railroaded: forced, effectively short. Worst.                              | One hidden route to plan: torstein.                    |
| **High richness** | Options that are obviously right or wrong, or all fine: easy, detour soup. | Several distinct routes that each need a plan: malene. |

Richness has no good direction of its own: torstein is low and malene high, and
both are top boards. So planning depth and sameness are tested, and richness is
read inside the table. A **deep decision** is a step whose options lead to
distinct routes and whose move pays off late. A choice where every option leads
to a variation of the same route is a free choice, the common case with many
blockers.

### Built so far

- **The dependency graph** (`dependency.ts`), checked against brute force. On
  1,223 stored routes of the tagged boards its order equals the pairs that hold
  in every valid order on 1,215. The other 8 can't be written as "this before
  that" at all (either of two moves may go first, but not neither), and there
  the graph keeps orders apart, the safe side. It never folds too much.
- **The route-tag harness** (step 2): `route-tags.ts` sorts routes into kinds
  and runs the sign test, and `bun scripts/study/route-tags-report.ts` prints
  every comparison for each measure in its `MEASURES` list. A new measure is one
  entry there.

- **Richness, sameness and moves that matter along a route** (`along-route.ts`),
  run on all 410 playable tagged boards in about 11 minutes.

### Results so far (2026-12-30)

Main test, 30 boards, right / wrong / tie. Go is 23 right. Each measure was run
once, with its definition fixed first.

| Measure      | All routes  | Too-easy routes left out (22) |
| ------------ | ----------- | ----------------------------- |
| trip         | 12 / 15 / 3 | 6 / 13 / 3                    |
| span         | 8 / 10 / 12 | 5 / 9 / 8                     |
| chain depth  | 8 / 11 / 11 | 5 / 9 / 8                     |
| sameness     | 14 / 14 / 2 | 11 / 10 / 1                   |
| richness     | 16 / 13 / 1 | 13 / 8 / 1                    |
| `deception`  | 17 / 4 / 9  | 13 / 2 / 7                    |
| `coverage`   | 18 / 7 / 5  | 15 / 3 / 4                    |
| v5 composite | 14 / 14 / 2 | 6 / 15 / 1                    |

- **Planning depth is a no-go, as trip, as span and as chain depth.** Trip leans
  the wrong way, more so with the too-easy routes left out: on many boards the
  boring route has the longer trip (atlas 7 against 2, vilde 8 against 5 and 3,
  candidate-28-f 5 and 5 against 2). The definition was shaped on nine boards
  Kasper named and did not carry to the 30. A long trip is as often a trudge as
  a plan.
- **Nothing new beats `deception`.** On the boards trip gets wrong, the
  interesting route usually has the higher `deception` (sebastian 7 against 1,
  camilla 9 against 5, mark-d 4 against 1, luffe-h 4 against 2).
- **Sameness is a no-go with the 66% grouping.** It gets one more run, with the
  grouping chosen in step 4, and no other change. It rests entirely on the
  grouping, and the grouping splits more than expected: malene has 7 routes at
  +0, from 20 solutions, where Kasper sees about 4.
- **Richness shows no direction,** as the model says. On the anchors it behaves
  as predicted: torstein has 1 route at +0 and none at +1, malene 7 and 19.
- Neither holds on interesting against untagged (richness 48 right and 51 wrong,
  sameness 44 and 49).
- **Lower bounds:** 12 boards have positions where the distance graph filled up
  (12 million states), so their counts may be low. One, jacob, is in the test
  set and counts as right for both measures.
- Step 3 isn't triggered: no go on sameness, and no position hit the node limit
  or the solution cap.

The planning-depth test waits for the example check.

### The rule list (Kasper, 2026-12-30)

"Just fairly simple opinions from building 300+ puzzles": a solution starts at
5, each rule adds or takes a little, and the total stays within 0 and 10. Built
as `rule-score.ts`, weights in one table; `rule-score-report.ts` prints fire
rates, ratings and named boards, and every rule is also a measure in the
route-tag test.

The list now, cut to six (2027-01-01):

| Rule                                            | Score      | Name              |
| ----------------------------------------------- | ---------- | ----------------- |
| Something bounces off the yellow                | +1         | `bounce-off-puck` |
| A portal is used                                | +0.5, once | `portal`          |
| Fewer than half of the bouncers are used        | −0.5       | `few-bouncers`    |
| The board has 6+ bouncers                       | −0.5       | `six-bouncers`    |
| Fewer than 18 squares are used (pending tuning) | −0.5       | `small-area`      |
| 22 or more squares are used (pending tuning)    | +0.5       | `large-area`      |

Cut, for showing no direction on tags or ratings: short hops (−1), 2 bouncers
used (+0.5), 3+ bouncers used (+1), 3+ bouncers stacked (−0.5). Their numbers
are in the per-rule table below.

Kasper's corrections to his first list, same day:

- "A piece moved out of the way as its only move, −0.5" is gone: clearing a path
  is a valid move.
- "All bouncers used, +1" became the three bouncer-count rules. On the board, 6+
  is bad, 5 is ok, 2 is fine, 1 is a change of pace. He gave no weight for 6+;
  −0.5 is a placeholder.
- "The yellow moves 3+ times in a 3×3" (−1) and "2+ times in a 2×2" (−0.5), at
  the start or end, became the short-hop rule. Its −1 is the 3×3 rule's weight.
- "Fewer than 1/4 of the squares" (16) is "probably not great at that tuning".
  The cut moved to 18, read off the table below.

His ratings by bouncers on the board:

| Bouncers on the board | 1   | 2    | 3    | 4    | 5    | 6    | 7   | 8   |
| --------------------- | --- | ---- | ---- | ---- | ---- | ---- | --- | --- |
| Rated boards          | 2   | 34   | 170  | 186  | 57   | 23   | 5   | 4   |
| Mean rating           | 3.0 | 3.09 | 3.34 | 3.25 | 3.31 | 2.72 | 2.1 | 2.5 |

His ratings by squares used on the first stored route. Short routes use fewer
squares, so part of this is length:

| Squares used | Rated boards | Mean rating | 2★ or less | Mean moves |
| ------------ | ------------ | ----------- | ---------- | ---------- |
| under 12     | 9            | 2.17        | 67%        | 5.2        |
| 12 to 13     | 18           | 2.89        | 39%        | 6.5        |
| 14 to 15     | 27           | 3.13        | 22%        | 6.9        |
| 16 to 17     | 45           | 2.81        | 29%        | 7.0        |
| 18 to 19     | 62           | 3.20        | 15%        | 7.5        |
| 20 to 21     | 59           | 3.38        | 10%        | 8.0        |
| 22 to 23     | 63           | 3.46        | 8%         | 8.0        |
| 24 to 25     | 49           | 3.29        | 6%         | 8.1        |
| 26 to 27     | 33           | 3.45        | 12%        | 8.1        |
| 28 to 31     | 36           | 3.44        | 11%        | 8.6        |
| 32 and up    | 14           | 3.50        | 0%         | 9.6        |

How the build reads the rules, each one Kasper's to correct:

- Bouncing off the yellow counts once per bounce; the others count once.
- A bounce off the yellow counts before the yellow has moved (58 routes), and a
  bouncer held at a portal exit by the yellow counts as bouncing off it (4).
- Short hops are three of the yellow's own moves in a row, other pieces may move
  in between, anywhere in the route. Only at the start or end is nearly the same
  set: 353 routes against 369.
- A bouncer is used when it moves or when it is the nearest piece something
  stops against.
- A stack is three or more pieces in a line where a move comes to rest, counting
  the piece that moved.
- A square is used when any piece starts on it, passes over it or lands on it.

**Results.** Main test right / wrong / tie (go is 23), and ρ with the ratings
(415 boards, first stored route) overall and at equal length. The v5 composite
reads 14 / 14 / 2 and 0.301 / 0.217.

| List                                                     | Main test  | Too-easy left out | ρ with rating |
| -------------------------------------------------------- | ---------- | ----------------- | ------------- |
| First list                                               | 18 / 7 / 5 | 11 / 7 / 4        | 0.289 / 0.226 |
| Bouncer rules reframed                                   | 20 / 4 / 6 | 14 / 4 / 4        | 0.283 / 0.205 |
| Ten rules: no out-of-the-way, short hops, small under 18 | 16 / 9 / 5 | 13 / 6 / 3        | 0.254 / 0.190 |
| The ten with the short-hop rule switched off             | 18 / 5 / 7 | 13 / 4 / 5        | 0.312 / 0.234 |
| Cut to six rules                                         | 18 / 3 / 9 | 12 / 3 / 7        | 0.337 / 0.249 |

- **The six were chosen by these same tags and ratings,** so their numbers here
  are a ceiling, not a test.
- **The picks are the only check the list wasn't shaped on, and it fails them.**
  On the 20 decisive b001 picks (first optimal solution of each board) the six
  get 9 right, 6 wrong, 5 ties; the ten got 9 / 7 / 4. "The longer board wins"
  gets 10 / 2 / 8.
- **The short-hop rule costs the list its lead.** It fires on 30% of routes and
  agrees with neither the tags nor the ratings. The 3×3 rule it replaced fired
  on 8% and read 5 / 1.
- The small-area cut was read off the ratings, so its ρ is not evidence. The
  tags are: 6 / 2 at 18 squares, 3 / 4 at 16.
- No list holds on interesting over untagged (the six: 49 / 30 / 32).

The ten-rule list, per rule:

| Rule              | Fires on (of 1,235 routes) | Main test, right / wrong  | Over untagged, right / wrong | ρ with rating, overall / equal length |
| ----------------- | -------------------------- | ------------------------- | ---------------------------- | ------------------------------------- |
| `bounce-off-puck` | 17.9%                      | 6 / 2                     | 17 / 22                      | 0.13 / 0.06                           |
| `portal`          | 28.7%                      | 8 / 0                     | 8 / 2                        | 0.25 / 0.26                           |
| `short-hops`      | 29.9%                      | 3 / 4                     | 16 / 26                      | 0.00 / 0.03                           |
| `few-bouncers`    | 22.2%                      | 5 / 2                     | 11 / 15                      | 0.13 / 0.06                           |
| `two-bouncers`    | 42.4%                      | 10 / 7                    | 28 / 22                      | 0.03 / 0.04                           |
| `three-bouncers`  | 42.5%                      | 7 / 7                     | 15 / 20                      | 0.05 / 0.00                           |
| `six-bouncers`    | 8.7%                       | same for a board's routes | same                         | 0.19 / 0.14                           |
| `stack`           | 25.9%                      | 6 / 5                     | 32 / 18                      | 0.04 / 0.10                           |
| `small-area`      | 19.3%                      | 6 / 2                     | 19 / 9                       | 0.23 / 0.12                           |
| `large-area`      | 50.5%                      | 7 / 1                     | 32 / 14                      | 0.18 / 0.07                           |

A positive ρ means the rule agrees with the ratings (a penalty sits on lower
rated boards). The rest of each test's boards are ties: most rules give both
routes of a board the same points.

- **Clear agreement:** `portal`, `large-area`, `small-area`, `six-bouncers`.
- **No direction:** `short-hops`, `two-bouncers` and `three-bouncers`. 85% of
  routes use 2 or more bouncers, so that pair is close to a constant. `stack`
  splits too.
- Totals run from 2.5 to 8, most at 5 to 6.5. The cap at 10 is never reached.

First optimal solution of the named boards, six rules:

| Board    | Kasper says          | Total | Fired                                     |
| -------- | -------------------- | ----- | ----------------------------------------- |
| alfred   | top tier             | 7     | `bounce-off-puck`, `portal`, `large-area` |
| camilla  | top                  | 6.5   | `bounce-off-puck`, `large-area`           |
| kim      | low anchor           | 6.5   | `bounce-off-puck`, `large-area`           |
| vera     | diverse, pretty good | 6     | `portal`, `large-area`                    |
| janni    | ok                   | 6     | `portal`, `large-area`                    |
| torstein | top                  | 5.5   | `large-area`                              |
| birgit   | nice, repeated       | 5.5   | `large-area`                              |
| carsten  | great                | 5     | nothing                                   |
| malene   | top anchor           | 5     | nothing                                   |
| luca     | top tier             | 5     | `portal`, `few-bouncers`                  |
| dagmar   | borderline too easy  | 4.5   | `small-area`                              |
| erik     | low anchor           | 4.5   | `few-bouncers`                            |
| preben   | ok, a bit easy       | 4     | `six-bouncers`, `small-area`              |

The bottom three are right. The top is not: nothing fires on carsten and malene,
luca sits at 5, and kim, a low anchor, is second. The list can mark a board
down; it has little to mark one up with. Alfred, luca and janni were named after
the list was built.

### A pool without weak boards (Kasper, 2027-01-01)

Kasper: his own glance can hardly tell solutions apart, it is "much more about
feeling", and the only proper way to judge is for him and others to rate boards
as they play. So flip the question: not which boards are interesting, but a
cutoff that keeps weak boards out of a pool of drafts for him to judge.

On the 415 rated boards with a stored route (15% at 2★ or less, 26% at 2.5★ or
less, 28% at 4★ or more), searching every stored metric, the rule-list features
and the board counts:

- **There is no hard cutoff for boring.** The best single rule for throwing
  boards out, picked on one half and checked on the other, flags 6% of boards;
  38% of those are 2★ or less and 16% are 4★ or more.
- **Keeping works better than throwing out, up to a ceiling.** The best keep
  rule picked on one half leaves, on the other half, 9% at 2★ or less and 38% at
  4★ or more. Stacking two or three conditions looks much better on the boards
  it was picked on (down to 2%) and no better on the other half (7%, 16% at 2.5★
  or less, about 41% at 4★ or more). About half the weak boards is what these
  features can remove.

A pool rule from Kasper's own opinions, nothing searched: **8 or more moves, and
every optimal route scores 5.5 or more on the six rules** (at least one plus, on
balance, even on the board's worst route).

| Pool                                         | Boards kept | 2★ or less | 2.5★ or less | 4★ or more |
| -------------------------------------------- | ----------- | ---------- | ------------ | ---------- |
| All rated boards                             | 415         | 15%        | 26%          | 28%        |
| 8+ moves                                     | 243         | 7%         | 15%          | 34%        |
| 8+ moves, every route 5.5+                   | 128         | 4%         | 9%           | 40%        |
| 9+ moves, every route 5.5+                   | 70          | 1%         | 7%           | 39%        |
| Generator output only, all                   | 103         | 18%        | 36%          | 30%        |
| Generator output, 8+ moves, every route 5.5+ | 25          | 0%         | 8%           | 52%        |

- The six rules and the two thresholds were chosen with these ratings in view,
  so expect the held-out figure, 5 to 7% weak, not the 4% here.
- The rated boards are not raw generator output: most are boards Kasper chose to
  edit. Raw output is probably weaker, so the pool's real rate is unknown until
  he rates a batch drawn from it. Those ratings are the check.

**Player ratings so far** (PostHog, `feedback_sent` with a rating, since
2026-11-20): 17 from production, on 9 puzzles. Another 96 are preview runs on
one puzzle. Not enough to read anything from.

### Generated drafts (2027-01-01)

Kasper asked for a generated puzzle, for fun. The repo has no generator any
more, so `generate-drafts.ts` is a rough one. If the drafts hold up, the method
gets turned into something a small model can run without judgement ("we need to
reverse engineer the criteria/method you used for generation").

**Method.** Start from a random board and change one thing at a time (move a
piece, the target, a hole or a portal; add, move or drop a wall), keeping a
change when the board scores the same or better. Restart after 400 changes
without a gain.

- **Random board:** 3 or 4 bouncers, a portal pair 7 times in 10, 0 to 2 holes,
  6 to 13 walls, half of them mirrored left to right.
- **Score while climbing** (first optimal solution only): 10 per move up to 10
  moves, minus 15 over 10, plus the taste value.
- **Taste value of a solution:** twice the rule-list total; 2 per mid-move block
  (a bouncer that moves twice and stops something in between), up to 2 of them;
  2 when every bouncer moves; 0.3 per move of the yellow away from the target,
  up to 6; 1 when the yellow makes 30 to 60% of the moves, else −1; 0.1 per
  square used, up to 30.
- **Finalist:** 9 or 10 moves, at most 6 optimal solutions, and every one of
  them 6 or more on the rule list. Ranked by the worst solution's taste value
  plus its rule total, plus 2 for 2 to 4 optimal solutions.
- **Second batch** (third argument `pretty`), after Kasper's verdicts: no holes,
  every wall mirrored left to right, 12 to 24 walls, 8 × the `emptyRegion`
  metric taken off while climbing, and finalists need `emptyRegion` at 0.35 or
  under. His named boards have 9 to 24 walls and mostly 0.11 to 0.33 there; the
  first batch had 6 to 11 walls and 0.55 to 0.78.

Twelve seeds for about five and a half minutes each give 200 to 500 finalists
per seed, most of them small variations of each other. The best 15 per seed land
in `web/scoring/study/gen/` (gitignored; the first batch is in `gen1/`).

**Kasper's verdicts, first batch.** "All pretty promising though." Ratings and
notes are in the candidate files.

| Candidate | Rating | Kasper                                                                                                                                                                                                                                                |
| --------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 105       | 3.5    | Nice setup of moves and technique, but railroaded. The holes contribute little, much of the board is shut off, and the board isn't pleasing to look at. Good as a "how do I make them stop here" puzzle; the discovery of where to go is not perfect. |
| 106       | 3      | Same deal: setup, portals, but a really boring board.                                                                                                                                                                                                 |
| 107       | 3.5    | Better, although the hole is not that great.                                                                                                                                                                                                          |
| 108       | 3.5    | Interesting, but on the heavy setup side, including a portal block.                                                                                                                                                                                   |
| 109       | 3.5    | Very promising, just ugly, and no need for the hole.                                                                                                                                                                                                  |

- **Holes** (Kasper): tricky to use, avoid them most of the time.
- **The pick didn't help.** 105 was chosen by eye from five seeds for its
  moves-that-matter shape (5 3 2 1 2 1 2 1 1 1 within +1, close to carsten); 106
  to 109 are the unpicked best of four other seeds and rated the same. So the
  script alone does as well as the pick.
- **Not captured by anything measured:** railroaded, heavy setup, discovery of
  where to go. Puck reach within 3 moves, `deadSpace` and removing each hole to
  see if the solutions change all failed to set 105 apart from his top boards.

**Second batch:** candidates 110 to 114, the best boards of five seeds in
`pretty` mode. Kasper: "all a bit boring". Rated 3, 2.5, 3, 3 and 3, against 3
to 3.5 for the first batch; on 112, "ending of variant C is interesting". So
mirrored walls, no holes and a fuller board did not help, and the second batch
rated lower than the first.

**Where this leaves the generator:** it reliably makes boards around 3 stars,
none weak and none good. Ten boards, mean 3.2, his overall mean is 3.24. The
climb optimises the rule list and mid-move blocks, which the study already
showed can't find his top boards, so more of the same objective is unlikely to
get past 3.5.

**Open before going further:**

- What makes a board not boring. Nothing measured captures it, and the second
  batch shows it isn't the look of the walls.
- A rule against heavy setup and against railroading. None exists yet.
- The script is rough: one file, no tests, weights inline.

### Moves that matter at each step (Kasper, 2026-12-30)

Kasper's definition: stand at step k of a solution. Count the distinct moves
from that position that start a solution within x of the best one from there, x
from 0 to 3. Useless moves don't count: the move has to bounce something or get
out of the way, so only direct solutions count (no one-slide detour), and a move
counts only if it can come first in one.

Built as `firstMoveCounts` in `along-route.ts`, run on every stored route of the
tagged boards (`along-route-run.ts`, 11 minutes) and drawn by
`viz-steps.ts --metric=matter`. Not a measure in the route-tag test yet: Kasper
says what shape is good first.

Within +1, per step from the start position, first optimal solution:

| Board    | Kasper says          | Moves that matter, within +1 |
| -------- | -------------------- | ---------------------------- |
| carsten  | great                | 5 2 2 3 3 1 1 1 1            |
| vera     | diverse, pretty good | 7 5 1 1 1 1 1 1              |
| camilla  | top                  | 9 9 3 1 1 2 1 1 1 1          |
| torstein | top                  | 3 3 3 2 1 1 1 1 1 1          |
| dagmar   | borderline too easy  | 10 8 7 3 2 1 2 1             |
| preben   | ok, a bit easy       | 7 7 6 6 5 1 2 1              |
| birgit   | nice, repeated       | 12 7 4 2 2 2 1 1             |
| erik     | low anchor           | 1 3 3 2 1 1 1                |
| kim      | low anchor           | 4 3 1 2 1 1 1 1              |
| malene   | top anchor           | 15 11 5 2 1 3 1 1 1          |
| alfred   | top tier             | 2 1 1 1 1 1 1 1              |
| luca     | top tier             | 10 9 6 4 3 1 1 1             |
| janni    | ok                   | 8 8 4 2 1 1 1                |

Kasper on the picture: open early, then narrow-ish is good. Great is when it
still gives a couple of "flair" ways to solve it, like carsten. What counts as
another way comes back to the canonical key, which is slightly flawed (step 4).

On the first nine, the easy or repeated boards stay wide for four or five steps,
the low anchors are narrow from the first move, and the good ones open wide or
moderately and close to one line within two or three steps. **The boards named
after that reading break it both ways.** Alfred, top tier, is narrower than the
low anchors: one line from the second move. Luca and malene, top tier, are as
wide as dagmar and birgit. Janni, ok, looks like luca. Width alone is not a
quality signal: it doesn't tell many ways from many versions of one way, and it
doesn't tell a narrow line that is hard to find from a forced one.

- One order per set of moves is searched, so a first move that only appears in
  another order of the same moves can be missed. Not measured.
- Lower bounds: 644 of 9,792 route-steps, on the same 12 boards as richness. All
  of preben's steps are lower bounds.

**Counting solutions instead of moves showed nothing.** Before Kasper gave the
definition above, ten readings of the solution counts per step (the old
waveform) were checked against the tags and came out flat (15 / 15 / 0, 16 / 13
/ 1, best 13 / 8 / 9). Against ratings on 310 boards ρ was between −0.13 and 0
at equal length, with no sweet spot in the middle. Exploratory, not part of the
test record.

### 1. Planning depth, defined on examples

- **A payoff** is another piece's move that this move sets up, as its stopper or
  by clearing its path. A piece's consecutive moves are one setup, so a move's
  payoff is found by following the piece until one of its moves has one. A
  piece's own next move is not a payoff.
- **Payoff span:** 1 + the moves that are forced between a move and its first
  payoff, whatever the order. Span 1 is a setup that can be played right before
  it is used; a long span is a commitment that pays off late. Both edge kinds
  decide what is forced; only enabling edges are payoffs.
- **Chain depth:** the most setups in a row, each one enabling the next. A
  piece's own consecutive moves don't add to it. It grows with move count, so it
  is compared at equal length, or as a share of the moves.
- The dependency check is shared: layer 1 and the route key (step 4) use it too.
  Timing and reuse (feature 5) likely folds in: a blocker needed for two stops
  in order is a chain.
- **Check first:** Kasper names a board with a route whose challenge is this
  chaining, ideally with a boring route on the same board. Spans and chains are
  computed for both, and he says whether they match what he sees.
- **Two reference points** for the definition. A mid-move block (a blocker with
  2+ moves that stops a piece between its first and last) is the smallest chain,
  and the board with more of them won 11 of 16 decisive picks. A puck move away
  from the target (`deception`) is a move that only pays off later. Planning
  depth should see both.
- **Later, only if this shows a signal:** a search-based version. At each choice
  point, how many moves the alternatives still look as good before they fail.
  Closer to what a player experiences, much more expensive.

**Examples Kasper named (2026-12-30),** with two readings of planning depth,
stoppers only, largest value on each optimal route:

- **Span:** from the move that puts the stopper in place to its first payoff.
- **Trip:** from the first move of that piece's run to the same payoff, so a
  blocker that takes five moves to get into place counts five.

| Board    | His words                               | Optimal solutions | Span per route      | Trip per route      |
| -------- | --------------------------------------- | ----------------- | ------------------- | ------------------- |
| carsten  | great                                   | 3                 | 1, 1, 1             | 3, 2, 5             |
| vera     | diverse (it has 4 optimal), pretty good | 4                 | 1, 1, 1, 1          | 4, 5, 5, 4          |
| birgit   | nice, but very repeated in solution     | 7, repeated       | 1, 2, 1, 1, 1, 1, 1 | 2, 2, 2, 3, 6, 6, 6 |
| dagmar   | interesting but borderline too easy     | 5                 | 1, 1, 1, 1, 1       | 1, 1, 1, 1, 2       |
| preben   | ok, but a bit easy                      | 4, samey          | 1, 1, 1, 1          | 2, 3, 2, 3          |
| camilla  | (tags) 2 interesting, 2 boring          | 4                 | 5, 5 and 1, 2       | 6, 5 and 4, 4       |
| torstein | anchor, top                             | 1                 | 4                   | 5                   |
| erik     | anchor, easy                            | 2                 | 1, 1                | 3, 3                |
| kim      | anchor, floor                           | 2                 | 3, 3                | 5, 6                |

- **Span misses carsten and vera:** 1 on every route of a board he calls great
  and one he calls pretty good. What those routes have is a blocker making a
  long trip to where it is needed, with nothing in between once it arrives.
- **Trip fits his words on eight of the nine** by a board's longest: 5 or 6 on
  carsten, vera, camilla, torstein and birgit, 2 or 3 on dagmar, preben and
  erik. Trip is the reading to test; span is reported beside it.
- **Kim fits neither:** trip 5 and 6 on the board he rates lowest, though for
  wasted space, not for being hard.
- **Span is counted to the first payoff.** On preben a blocker is placed to stop
  the puck on the next move and happens to stop another blocker five moves
  later; counting that second use would give a span of 4 on a board he calls a
  bit easy.
- All of these boards were read before the definition was fixed, so they are
  examples it was shaped on, not evidence for it.

### 2. Route-tag test (go/no-go)

The ground truth is `solutionTags` in `deno/candidates/`: 412 tagged boards and
752 tagged routes (514 interesting, 227 boring, 45 of them both). Tags sit only
on stored optimal routes, so the routes on one board share a length. A route
tagged both is **mixed**: some parts of it are interesting and some boring. A
route with no tag on a tagged board is one Kasper had nothing to say about, and
a mixed route is better than that (Kasper, 2026-12-30). So the order is
interesting, mixed, untagged. Where boring sits against untagged is open.

- **Test set: 30 boards** with an interesting-only route and a boring-only
  route. minMoves 6–11, 3–7 pieces, 30 different board families, all with stored
  v5 route metrics. Mixed routes belong to neither side, so they sit out of this
  test.
- A new `web/scripts/study/route-tags.ts` loads every candidate with tags,
  whatever its source. `loadPool` drops corpus and promoted ones, so it can't be
  reused as is.
- Planning depth comes from the tagged route's own graph, with no search.
- Sameness and richness are counted from each position along the route, steps 1
  to n−1, at +0..+3 over the remaining optimum. Step 0 is the same position for
  every route on a board, so it can't separate routes.
- The counts are exact with the search as it is: +3 from the start position
  takes about a second (brian, dylan, manfred: at most 65,000 nodes), and no
  solution is found twice. Report any position that still caps at 3 million
  nodes as a lower bound.
- Route grouping for now: land cover over 66%, against every route counted so
  far, not only optimal ones.
- **Two primary measures, fixed up front:** planning depth (higher on
  interesting routes; the reduction is chosen with its definition in step 1) and
  sameness (variations per route at +0 and +1, higher on boring routes).
- **Reported, no go/no-go:** richness (the mean over steps of log(1 + distinct
  routes)), placed against planning depth as in the table. Exploratory only:
  deep decisions, the min over steps, detours per route at +2 and over.
- **Test:** per board, the mean of the interesting-only routes vs the mean of
  the boring-only ones, then a one-sided sign test over the 30 boards. A tie
  counts as a miss.
- **Go** for a measure if it points the right way on at least 23 of 30 boards (p
  ≈ 0.003 each, which keeps the two together under 0.01). Otherwise look at the
  boards it gets wrong with Kasper before changing anything.
- **Baselines** on the same 30 boards, from the stored per-route values:

  |              | Right | Wrong | Tie |
  | ------------ | ----- | ----- | --- |
  | `deception`  | 17    | 4     | 9   |
  | `coverage`   | 18    | 7     | 5   |
  | v5 composite | 14    | 14    | 2   |

  A measure has to add to `deception`. List the boards each one gets right; a
  measure that only repeats `deception`'s boards is redundant. Report how
  strongly the measures correlate, for the same reason.
- **The order as a second check,** on planning depth, direction only:

  | Higher      | Lower    | Boards |
  | ----------- | -------- | ------ |
  | interesting | untagged | 111    |
  | interesting | mixed    | 23     |
  | mixed       | untagged | 10     |
  | mixed       | boring   | 6      |

  Interesting against untagged is the large one and should hold clearly. The two
  smallest are reported, not tested. There are 491 untagged optimal routes on
  tagged boards. 15 of the 111 boards have 8 or more optimal routes, where an
  untagged route may be one nobody looked at, so they are reported apart.

  No stored value holds on interesting against untagged: `deception` 38 right
  and 33 wrong, `coverage` 40 and 40, the composite 33 and 72. With this many
  ties, read right against wrong, not p.
- Exploratory: a mixed route's per-step values should spread wider than a clear
  route's. The tags don't say which part is which, so this can't be tested step
  by step.
- **Without the too-easy routes** (22 boards left): boring carries some
  easiness, 60 of 227 boring routes are also tagged too-easy against 24 of 514
  interesting ones. The direction should hold there too.
- **Anchors as a prediction,** in the same run: torstein low richness and long
  span, malene high richness and long span, erik and kim short span. Malene
  should come out at about 4 distinct routes, from 20 canonical ones.

### 3. Counts under strict identity (after a go on sameness)

The search yields one solution per move set. Strict identity splits a move set
only when two of its valid orders give different graphs.

- For each move set found, enumerate its valid orders and group them by graph.
  Most have one. List every split.
- **Check:** `graph-check.ts` compares the graph with brute force on every
  stored route. Extend it to the solutions the search finds.
- **If a position caps at +3:** about 90% of the solutions the search finds are
  padded (manfred at +3: 16 irreducible of 1,103), so prune during the search.
  Stop a path as soon as one slide could replace two of a piece's moves.
  Irreducibility stays a check at the end, because it depends on the whole
  solution.
- **Done:** no lower bounds at +0..+3 across the test set and the pool; counts
  equal to today's on heino, magne, candidate-12, olav and mathilde, except for
  the listed splits.

### 4. A canonical route grouping (layer 2)

Shortest-first greedy grouping depends on order, and a threshold is one more
setting. Try a threshold-free **route key**: the graph's puck-stopping edges,
with the **stop cells**, not which blocker got there. Solutions with the same
key are one route. This matches what Kasper looks at (blockers stopping each
other, the puck used as a stop) and folds interchangeable blockers, such as
candidate-20-m's two optimal solutions that differ only in a blocker reaching E6
from A6 or from H6.

- **Same-or-different labels:** about 30 pairs of optimal routes, each pair from
  one board, and Kasper marks each as the same route or two. 181 tagged boards
  have 3+ optimal routes to draw from. Include pairs with the same puck stops
  and a different blocker setup: the key folds those, and he says whether that
  is right.
- **The `unique` tags** (275) check one direction: a route tagged `unique` must
  come out as its own route. They can't show a missed merge, because an untagged
  route isn't a variation by default, and a key that never merges passes.
- Kasper also judges the key against the 66% grouping on the three open examples
  (dylan's two optimal routes, dylan's +1 detour, candidate-20-m's +1 route) and
  on the anchors. **His judgement and the labels pick the grouping, not the
  boring/interesting test.**
- **Two boards where the 66% grouping disagrees with Kasper, in opposite
  directions.** Malene: he sees about 4 routes, the grouping 7 (it splits too
  much). Vera (candidate-39-d): he calls it diverse because it has 4 optimal
  solutions, the grouping sees 2 (it folds too much). On vera, routes 1 and 4
  differ only in where the F2 blocker steps aside, and route 3 shares its last
  five moves with route 2. A grouping has to get both boards right.
- **Dagmar,** a third: Kasper counts its 5 optimal solutions as 5, the grouping
  sees 3. So with few optimal solutions he takes the plain count of move sets;
  it is on malene's 20 that he groups.
- **Preben** is the samey case: its 4 optimal solutions are one route with two
  free choices (which blocker comes down to D3, and which side C3 is reached
  from). The grouping sees 2; a route key on stop cells would see 1.
- **Birgit** is the repeated case: 7 optimal solutions, the same three puck
  moves in all of them, and one of two ideas for getting a blocker to G5, done
  with whichever blocker is at hand.
- **No simple key matches his words on all five.** Routes counted at optimal
  length:

  | Board  | His words     | Solutions | 66% cover | Puck stop cells | All stop cells | Graph shape |
  | ------ | ------------- | --------- | --------- | --------------- | -------------- | ----------- |
  | vera   | diverse       | 4         | 2         | 1               | 4              | 4           |
  | dagmar | interesting   | 5         | 3         | 5               | 5              | 5           |
  | preben | samey         | 4         | 2         | 1               | 1              | 2           |
  | birgit | very repeated | 7         | 5         | 1               | 5              | 4           |
  | malene | about 4       | 20        | 7         | 6               | 10             | 17          |

  The puck-stop key proposed above fails on vera, where the puck makes the same
  two moves in all four and the variety is in the blocker's trip. Keying on
  every move's stop cell gets vera, dagmar and preben, and leaves birgit and
  malene split, because a mirrored blocker lands on other cells. Graph shape
  (who sets up whom, cells ignored) was a quick hash, not a careful one.
- **Vera's tags follow the mid-move block, not span.** In both interesting
  routes the puck is parked at A3, stops the blocker and moves on. Both untagged
  routes use the F2 blocker stepping out and back. Largest span is 1 on the
  interesting and unique route under either reading of payoff.
- Fallback if the key fails: connected groups in the overlap graph, where every
  pair in a group is over the threshold, so overlap can't chain.
- Rerun step 2 once with the chosen grouping.

### 5. By-product: effective length (difficulty)

Kasper (2026-12-29): very low richness, such as a railroaded start, makes the
puzzle effectively shorter, because a forced opening isn't a decision.

- **Effective length** = minMoves − the leading steps with exactly one distinct
  route at +0..+1. Kasper confirms the definition of "forced" on examples first.
- Planning depth refines it: a forced move with span 1 adds nothing, while a
  forced move that sets up something far ahead still counts.
- Test it against behavioural difficulty (`pct_optimal_adj` from
  `deno task behavioral-reports`) vs plain minMoves. It is a difficulty signal,
  kept apart from the quality score.

### 6. Then the board level

- This is where the new score is built, from nothing. No weight carries over
  from v5.
- **What carries over:** the ground truth (ratings, route tags, picks) and the
  generator's gates, which never used the composite. Single metrics come back
  only if they earn it on the tags, as `deception` and `coverage` do so far.
- **Too-easy needs a home.** It is the one thing v5 measured (on 11 of 13 boards
  the too-easy route scores below the interesting one). Effective length
  (step 5) is the candidate; check it on those boards.
- Board quality from the route measures: the agreed profile (few but more than
  zero distinct routes at +0..+2, few near-optimal detours, longer routes fine,
  little sameness) and planning depth, compared at equal minMoves or as a share
  of the moves, so a long board doesn't score for its length.
- Picks resume from b002 as a whole-board check, with pairs at equal minMoves
  where possible (`pairs.ts` doesn't match them yet), aiming at about 100
  decisive picks.
- Features 3, 4 and 6 (puck locked, stack-only, clone solutions) wait for this.
  Clone solutions likely fold into the route grouping, timing and reuse into
  planning depth.

### Kasper decides

- The example board for planning depth, and whether its numbers match (step 1).
- Whether moving a piece out of the way is a payoff, or only putting a stopper
  in place (step 1). The examples lean to stoppers only: with clearing counted,
  camilla's boring routes and dagmar stop looking easy.
- Whether an untagged route sits above or below a boring one, and whether
  untagged always means seen (step 2).
- Go/no-go per measure after step 2, and what to do with the boards it gets
  wrong.
- The route grouping, from the same-or-different labels and the examples (step
  4).
- What "forced" means for effective length (step 5).

## Parked

- **Solver bug:** `stateKeyAt` packs states as `key * 65 + pos`, which is
  inexact past 8 pieces. Boards with 9+ pieces get unplayable solutions and
  maybe a wrong minMoves (p:ditte, p:ene, p:nis, p:pil, p:ulf, c:csaba-f).
  They're excluded from the study. Kasper parked it on 2026-12-26.
- **Near-optimal DAG:** the solver's `nearDag` holds only some optimal+1
  solutions, so `canonical.ts` searches separately.
- **The November rescale** stays unshipped until the new features land.
