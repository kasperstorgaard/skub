# Calibration study: handoff

Branch `study/compare-picks`, last updated 2026-12-26. No PR. `CALIBRATION` and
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

## What we learned today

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

## Open, for the big-screen session

1. **Judge the three examples** at the end of `web/scoring/study/detours.log`
   (rerun `bun run scripts/study/detours.ts` if gone): dylan's two optimal
   routes (42% shared → distinct?), dylan's +1 detour (92% → variation?), and
   candidate-20-m's +0/+1 pair (40% → distinct?). Then pick the threshold: 50%,
   66% or 80%. It moves counts a lot (brian 32/83/319 distinct).
2. **Confirm the profile:** few but more than zero distinct routes at +0..+2,
   few near-optimal detours, longer distinct routes fine.
3. **Cost before a full-pool run:** a one-time run of about 5 h at today's cost is
   acceptable (Kasper, 2026-12-26), but take the quick wins first. Half the
   positions stop at the search cap, mostly the opening ones. Candidates: stop
   counting at a ceiling (say 1,000 direct solutions, since "lots" is enough),
   run boards in parallel workers, and only count +0..+3 exactly, since +4+ is
   mostly cap-bound anyway.
4. **Then step 4:** test against picks, beyond what move count explains. Pick
   b002 onwards first (target about 150 picks).
5. **Features 3–6** (puck locked, stack-only, timing and reuse, clone solutions)
   are not built. Clone solutions likely folds into the detour/route count.

## Parked

- **Solver bug:** `stateKeyAt` packs states as `key * 65 + pos`, which is
  inexact past 8 pieces. Boards with 9+ pieces get unplayable solutions and maybe
  a wrong minMoves (p:ditte, p:ene, p:nis, p:pil, p:ulf, c:csaba-f). They're
  excluded from the study. Kasper parked it on 2026-12-26.
- **Near-optimal DAG:** the solver's `nearDag` holds only some optimal+1
  solutions, so `canonical.ts` searches separately.
- **The November rescale** stays unshipped until the new features land.
