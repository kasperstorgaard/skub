# Calibration study: handoff

Branch `study/compare-picks`, last updated 2026-12-29. No PR. `CALIBRATION` and
`compositeScore` are unchanged and stay that way until Kasper says otherwise.

## Where it stands

- **Branch:** `main` is merged in (at `82fbfc7`); the study code sits on top.
- **Picks:** b001 is judged (31 lines, one same-family pair: lilli-e vs
  lilli-d). b002 is queued, 30 pairs, none same-family, not picked yet.
- **Pairing:** from b003, batches never pair two edits of one board, including
  a shipped puzzle and the edits of the candidate it was promoted from
  (`lineage` in `deno/scripts/study/pairs.ts`).
- **Picking on a phone:** `deno/vite.config.ts` allows `.trycloudflare.com`.
  Start the `deno` service, then Scripts → Tunnel → Cloudflare, then open
  `/candidates/compare?batch=b002`. The URL has no password, so close the
  tunnel afterwards. A fresh checkout first needs
  `deno run -A scripts/generate-manifest.ts`.

## Study code (`web/scripts/study/`)

Run from `web/`. Outputs go to `web/scoring/study/` (gitignored).

| Script | What it does |
| --- | --- |
| `features.ts --feature=filler\|filler-v1\|openings` | per-board feature tables and top/bottom 4 |
| `viz-steps.ts --metric=moves\|solutions --budget=remaining\|total\|compare` | waveform PNG, one track per board (`--rows`, `--refs`) |
| `detours.ts` | distinct routes vs detours by length, overlap examples |

The base pieces are `stop-events.ts` (what stops each move), `pool.ts` and
`solve-worker.ts` (the compare-batch pool, with cached solves), `canonical.ts`
(solution enumeration from a position) and `overlap.ts` (the detour rule).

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

## Plan (2026-12-29)

Assessment that led here: the possibility framing is the first metric that
gets close to boring vs interesting, but it is untested, it has more settings
(measure, threshold, references, budget) than b001's ~20 decisive picks can
choose between, raw counts grow with length, and the opening positions hit the
search cap. Head-to-head picks are a weak ruler for this. The route tags are a
better one: they already say "this route is boring, that one is interesting".

Rule for every step: fix the definition on examples first, then test it once.
Don't let a test choose between settings.

### 1. Planning depth, defined on examples

Kasper (2026-12-29): the challenge comes from picking options one after
another, not only from finding the next waypoint by ruling out impossible
positions. Richness counts the ways forward; it doesn't say how far ahead a
player must look to choose between them. Two routes can have the same counts at
every step while one is solved a waypoint at a time and the other needs a plan.

- **Dependency:** move j depends on an earlier move i if i's piece is what stops
  j, or i cleared or blocked j's path.
- **Payoff span:** moves until a later move first depends on this one. Span 1 is
  waypoint-finding; a long span is a setup that has to be planned.
- **Chain depth:** the longest run of moves that each depend on the previous.
- **Choice points with a long span:** steps where the route counts show real
  alternatives and the move taken pays off late. This is where planning depth
  meets richness.
- The dependency check is the same one steps 3 and 4 need: independent moves for
  the sleep sets, "what stopped the puck" for the route key. Timing and reuse
  (feature 5) likely folds in: a blocker needed for two stops in order is a
  chain.
- **Check first:** Kasper names a board with a route whose challenge is this
  chaining, ideally with a boring route on the same board. Spans and chains are
  computed for both, and he says whether they match what he sees.
- **Later, only if this shows a signal:** a search-based version. At each
  choice point, how many moves the alternatives still look as good before they
  fail. Closer to what a player experiences, much more expensive.

### 2. Route-tag test (go/no-go, current counts)

The ground truth is `solutionTags` in `deno/candidates/`: 412 tagged boards, 227
boring and 514 interesting routes, and **65 boards carry both** (minMoves 5–11,
none over 8 pieces). It was 13 boards in August.

- A new `web/scripts/study/route-tags.ts` loads every candidate with tags,
  whatever its source. `loadPool` drops corpus and promoted ones, so it can't be
  reused as is.
- For each tagged route, count from each position along it, steps 1 to n−1, the
  direct solutions at +0..+3 over the remaining optimum. Step 0 is the same
  position for every route on a board, so it can't separate routes.
- Route grouping for now: land cover over 66%, against every route counted so
  far, not only optimal ones.
- **Two primary measures, fixed up front:** richness, the mean over steps of
  log(1 + distinct routes), and planning depth from step 1 (the reduction is
  chosen with the definition). Others (min over steps, detours per distinct
  route) are reported as exploratory only.
- **Test:** per board, the mean of the interesting routes vs the mean of the
  boring ones, then a sign test over the 65 boards. Baseline: the stored v5
  per-route composite on the same boards (August: 44%, p = 0.81). Report how
  many positions are lower bounds.
- First check that tagged routes on one board share a length. If they don't,
  compare equal-length routes only.
- **Anchors** in the same run: torstein, malene, erik, kim. Expected: malene
  about 4 distinct routes near optimal, torstein few but more than zero, erik
  and kim low.
- **Go** for a measure if it points the right way on at least 46/65 boards
  (p < 0.005 each, since there are two). Otherwise look at the boards it gets wrong with
  Kasper before changing anything.

### 3. Exact counts: partial-order reduction (after a go on richness)

Most of the search is the same moves in a different order. `getCanonicalMoveKey`
collapses those only after they are found.

- **Sleep sets:** two moves are independent if they move different pieces and
  neither slide passes through or ends on the other's cells. Explore only one
  order of independent moves. This also gives a canonical "same solution": two
  orders count as one only when the order can't change the outcome.
- **Prune detours during the search:** stop a path as soon as one slide could
  replace two of a piece's moves, instead of checking after the solution is
  found. Irreducibility stays a check at the end, because it depends on the
  whole solution.
- **Done:** identical counts to today's on the boards that complete now (heino,
  magne, candidate-12, olav, mathilde), and no lower bounds at +0..+3 across the
  pool.

### 4. A canonical route grouping

Shortest-first greedy grouping depends on order, and a threshold is one more
setting. Try a threshold-free **route key**: where the puck comes to rest, plus
what stopped it each time it was stopped by a piece. Solutions with the same key
are one route. This matches what Kasper looks at: blockers stopping each other,
the puck used as a stop.

- Kasper judges it against the 66% grouping on the three open examples (dylan's
  two optimal routes, dylan's +1 detour, candidate-20-m's +1 route) and on the
  anchors. **His judgement picks the grouping, not the test.**
- Fallback if the key fails on examples: connected groups in the overlap graph,
  where every pair in a group is over the threshold, so overlap can't chain.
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

- Board quality from the route counts: the agreed profile (few but more than
  zero distinct routes at +0..+2, few near-optimal detours, longer routes fine).
- Picks resume from b002 as a whole-board check, with pairs at equal minMoves
  where possible (`pairs.ts` doesn't match them yet), aiming at about 100
  decisive picks.
- Features 3, 4 and 6 (puck locked, stack-only, clone solutions) wait for this.
  Clone solutions likely fold into the route grouping, timing and reuse into
  planning depth.

### Kasper decides

- The example board for planning depth, and whether its numbers match (step 1).
- Go/no-go per measure after step 2, and what to do with the boards it gets
  wrong.
- The route grouping, from examples (step 4).
- What "forced" means for effective length (step 5).

## Parked

- **Solver bug:** `stateKeyAt` packs states as `key * 65 + pos`, which is
  inexact past 8 pieces. Boards with 9+ pieces get unplayable solutions and maybe
  a wrong minMoves (p:ditte, p:ene, p:nis, p:pil, p:ulf, c:csaba-f). They're
  excluded from the study. Kasper parked it on 2026-12-26.
- **Near-optimal DAG:** the solver's `nearDag` holds only some optimal+1
  solutions, so `canonical.ts` searches separately.
- **The November rescale** stays unshipped until the new features land.
