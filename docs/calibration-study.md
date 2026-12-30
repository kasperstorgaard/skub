# Calibration study: handoff

Branch `study/compare-picks`, last updated 2026-12-30. No PR. `CALIBRATION` and
`compositeScore` are unchanged and stay that way until Kasper says otherwise.

## Where it stands

- **Next:** the plan below, planning only so far; nothing of it is built.
  Step 1 waits on Kasper naming an example board for planning depth.
- **Branch:** `main` is merged in (at `82fbfc7`); the study code sits on top.
- **Picks:** b001 is judged (31 lines: 30 pairs, 10 ties, about 20 decisive;
  one same-family pair: lilli-e vs lilli-d). b002 is queued, 30 pairs, none same-family, not picked yet.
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

### The model

**Two layers.** Only the first one decides what a solution is.

1. **Canonical identity, strict.** A solution is a dependency graph: each move
   a node, an edge only where one move changes another (it stops it, or clears
   or blocks its path). The same moves in another order are one solution only
   when no move changes another, so x-then-y and y-then-x fold only when they
   don't touch. Blocker identity stays: A6→E6 and H6→E6 are two solutions.
   This is a slight change from today's sorted `getCanonicalMoveKey`, and it
   merges slightly less: two orders stay apart when the order changes the
   outcome. A mistake here silently deletes real solutions, so nothing else
   belongs in this layer.
2. **Grouping, measured, never deleting.** Samey vs distinct is a similarity
   between solutions that exist. It decides what counts as a variation of a
   route, never removes one. Interchangeable blockers, overlap thresholds and
   the route key all live here. A mistake shows up as a wrong count, which the
   tags can catch.

**Three measures**, all read from the graphs:

- **Richness:** how many distinct routes a position has (+0..+3).
- **Planning depth:** how far ahead a player must look to choose. Kasper
  (2026-12-29): the challenge comes from picking options one after another, not
  only from finding the next waypoint by ruling out impossible positions.
- **Sameness:** variations per route at +0 and +1. Kasper: 4+ very similar
  solutions is generally bad, typically on high-blocker boards. Richness
  doesn't punish these (they fold into one route) and planning depth doesn't
  see them (interchangeable blockers can still be long setups), so it needs
  its own negative.

Richness and planning depth are two axes, not rivals:

| | Short span (waypoint by waypoint) | Long span (needs a plan) |
| --- | --- | --- |
| **Low richness** | Railroaded: forced, effectively short. Worst. | One hidden route to plan: torstein. |
| **High richness** | Options that are obviously right or wrong, or all fine: easy, detour soup. | Several distinct routes that each need a plan: malene. |

If this holds, planning depth is the quality axis and richness the flavour (one
brilliant route vs many good ones), which would explain why richness alone kept
coming out non-monotonic. A **deep decision** is a step whose options lead to
distinct routes and whose move pays off late. A choice where every option leads
to a variation of the same route is a free choice, the common case with many
blockers.

### 1. Planning depth, defined on examples

- **Payoff span:** dependency levels until a later move first depends on this
  one, in the graph, not in the move list, so swapping independent moves can't
  change it. Span 1 is waypoint-finding; a long span is a setup that has to be
  planned.
- **Chain depth:** the graph's height.
- The dependency check is shared: layer 1, the sleep sets (step 3) and the
  route key (step 4) all use it. Timing and reuse (feature 5) likely folds in: a
  blocker needed for two stops in order is a chain.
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
- For each tagged route, measure from each position along it, steps 1 to n−1,
  at +0..+3 over the remaining optimum. Step 0 is the same position for every
  route on a board, so it can't separate routes.
- Route grouping for now: land cover over 66%, against every route counted so
  far, not only optimal ones.
- **Three primary measures, fixed up front:** richness (the mean over steps of
  log(1 + distinct routes)), planning depth (the reduction is chosen with its
  definition in step 1), and sameness (variations per route at +0 and +1,
  expected higher on boring routes). Exploratory only: deep decisions, the min
  over steps, detours per route at +2 and over.
- **Test:** per board, the mean of the interesting routes vs the mean of the
  boring ones, then a one-sided sign test over the 65 boards. Baseline: the
  stored v5 per-route composite on the same boards (August: 44%, p = 0.81).
  Report how many positions are lower bounds.
- First check that tagged routes on one board share a length. If they don't,
  compare equal-length routes only.
- **Anchors as a prediction,** in the same run: torstein low richness and long
  span, malene high richness and long span, erik and kim short span. Malene
  should come out at about 4 distinct routes, from 20 canonical ones.
- Report how strongly the measures correlate. If two move together, one of them
  is redundant.
- **Go** for a measure if it points the right way on at least 44/65 boards
  (p ≈ 0.003 each, which keeps the three together under 0.01). Otherwise look at
  the boards it gets wrong with Kasper before changing anything.

### 3. Exact counts: partial-order reduction (after a go on richness or sameness)

Most of the search is the same moves in a different order. `getCanonicalMoveKey`
collapses those only after they are found.

- **Sleep sets:** explore only one order of moves that don't touch (no edge in
  the dependency graph). The search then yields exactly one order per layer-1
  solution.
- **Prune detours during the search:** stop a path as soon as one slide could
  replace two of a piece's moves, instead of checking after the solution is
  found. Irreducibility stays a check at the end, because it depends on the
  whole solution.
- **Done:** identical counts to today's on the boards that complete now (heino,
  magne, candidate-12, olav, mathilde), except where the strict identity keeps
  two orders apart, each such case listed; and no lower bounds at +0..+3 across
  the pool.

### 4. A canonical route grouping (layer 2)

Shortest-first greedy grouping depends on order, and a threshold is one more
setting. Try a threshold-free **route key**: the graph's puck-stopping edges,
with the **stop cells**, not which blocker got there. Solutions with the same key
are one route. This matches what Kasper looks at (blockers stopping each other,
the puck used as a stop) and folds interchangeable blockers, such as
candidate-20-m's two optimal solutions that differ only in a blocker reaching E6
from A6 or from H6.

- **Validate against the `unique` tags** (275): a route tagged `unique` should
  come out as its own route, and its untagged siblings as variations.
- Kasper also judges it against the 66% grouping on the three open examples
  (dylan's two optimal routes, dylan's +1 detour, candidate-20-m's +1 route) and
  on the anchors. **His judgement and the tags pick the grouping, not the
  boring/interesting test.**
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

- Board quality from the route measures: the agreed profile (few but more than
  zero distinct routes at +0..+2, few near-optimal detours, longer routes fine,
  little sameness) and planning depth.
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
- The route grouping, from examples and the `unique` tags (step 4).
- What "forced" means for effective length (step 5).

## Parked

- **Solver bug:** `stateKeyAt` packs states as `key * 65 + pos`, which is
  inexact past 8 pieces. Boards with 9+ pieces get unplayable solutions and maybe
  a wrong minMoves (p:ditte, p:ene, p:nis, p:pil, p:ulf, c:csaba-f). They're
  excluded from the study. Kasper parked it on 2026-12-26.
- **Near-optimal DAG:** the solver's `nearDag` holds only some optimal+1
  solutions, so `canonical.ts` searches separately.
- **The November rescale** stays unshipped until the new features land.
