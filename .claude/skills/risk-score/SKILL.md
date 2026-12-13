---
name: risk-score
description: Score a web/ PR (or a whole stack) under rule 13's risk budget. Reads the diff, reports width and depth steps with their factors, and lets score.ts do the arithmetic. Use as "risk-score <pr-number>" or "risk-score --stack <tip-branch>".
---

# Risk score (rule 13)

Rule 13 of `docs/cloudflare-move/rules.md`: scope = 2^(1 + width + depth), each
step 0-2, budget 8. You read the diff and judge only the steps and the factors
behind them; `score.ts` does the arithmetic; the higher of your score and the
PR's stated score counts.

**Run it in a fresh agent** (Haiku, high effort), not in the session that wrote
the PR, e.g. "Use the risk-score skill on PR 336." The scorer must read the diff
independently.

## Targets

- `336`: one PR, diffed against its **base branch** (these PRs are stacked), not
  `main`.
- `--stack feat/web-boot`: the stack, diffed from its tip to `origin/main`,
  scored like one change. **Informational only**; when a stack lands is Kasper's
  call.

## Steps

1. **Resolve the target.** `git fetch origin`. Then:
   - PR: `gh pr view <n> --json baseRefName,headRefName`. BASE =
     `origin/<baseRefName>`, HEAD = `origin/<headRefName>`. Don't fetch the body
     yet.
   - Stack: BASE = `origin/main`, HEAD = `origin/<tip-branch>`.
2. **Page-width evidence.** `select-e2e` reads files from the working tree, so
   run it in a checkout of HEAD:
   `git worktree add --detach "$(mktemp -d)/risk" <HEAD>`,
   `cd <that>/web && bun install --frozen-lockfile`, then
   `BASE_REF=<BASE> DEPLOY_SHA=<HEAD> bun run select-e2e 2>&1` (it logs to
   stderr; stdout is the test list). Remove the worktree afterwards.
3. **Judge the steps** from `git diff --no-renames BASE...HEAD`, using the rules
   below. Only changes under `web/` and `.github/workflows/web-verify.yml`
   count; ignore `deno/`. Write down the steps JSON (format below) **before**
   step 4, and don't revise it afterwards.
4. **Read the PR's stated score** (PR mode only): the line
   `**Risk budget:** ... → N of 32` in the body after the `<!-- spec:end -->`
   marker (`gh pr view <n> --json body`). Ignore the spec's own PR table. None
   stated: omit `--pr-score`.
5. **Run the script**:
   `echo '<json>' | bun .claude/skills/risk-score/score.ts [--pr-score N]`
   (`--budget N` if an overrun was agreed). Exit 1 means over budget, 2 means
   the JSON was invalid.
6. **Report**: your score, the PR's score, the counting score (the max), budget
   pass/fail, the steps and their factors. If the PR's stated score is lower
   than yours, say so plainly. In stack mode, label the report "informational".

Never post anything on the PR, and never change files, unless asked.

## Scoring the steps (each an integer 0, 1 or 2)

**Width**: how far the change reaches.

- 0: a single place (one page with its sub-states).
- 1: two or more pages.
- 2: all over the app: the blast radius selects every test (a shared layout,
  global CSS, middleware), once `web/` is wide (rule 8).

**Depth** is three steps, each judged on its own; the script takes the highest.

- `behaviour`: e2e assertions changed, handler or flow behaviour changed.
- `ui`: components and islands touched.
- `server`: handler, store or `server/` code touched.
- Each is 0 (trivial), 1 (moderate), 2 (complex), on a gradual scale. New code
  is not 2 by being new: a straightforward new handler, component or module is
  1, like a moderate edit to existing code. 2 is for complex work: a new
  mechanism (a first island root, a new write or sync path, a state machine) or
  a rework of core behaviour. Examples of 1: a read-only handler, a
  presentational component, a pure module, a port lifted from Deno with small
  changes. A trivial edit (rename, comment, constant, copy) is 0. An axis the
  diff doesn't touch is 0. When torn between two steps, take the lower and name
  the factor that would raise it.

## Rules for the hard cases

1. **Once `web/` is wide, config classified `full` sets width 2, even for a
   trivial touch.** Any change to a file `classifyFile`
   (`web/scripts/lib/blast-radius.ts`, config `web/e2e/blast-radius.config.ts`)
   classifies `full` (`cloudflare.config.ts`, `astro.config.*`, `package.json`,
   `bun.lock`, `tsconfig.json`, `public/**`, `.github/workflows/web-verify.yml`,
   layouts, middleware, CSS, `src/pages/api/**`, `src/pages/auth/**`, ...) is
   width 2 once `web/` is a wide app (rule 8). This is intended: the blast
   radius selects every test, so only a trivial change fits the budget there.
   Don't talk yourself down to 0 or 1.
2. **Code no page uses yet takes its width from reach.** If `select-e2e` finds
   no page importing the changed file (no test selected for it), or the import
   graph shows nothing reaches it, ignore its `full` classification for width
   and use reach: one module is 0, several modules in one layer is 1, several
   layers is 2. Layers (`web/CLAUDE.md`): `game/`, `lib/`, `server/`, `db/`,
   `client/`, `components/`, `islands/`, and
   `pages/`+`layouts/`+`worker.ts`+`middleware.ts`. This applies to
   `src/server/**` and `src/db/**` (classified `full` only because no page graph
   can see them). It never overrides `full` for files that are wired in by
   config or the runtime: `cloudflare.config.ts`, `astro.config.*`,
   `package.json`, `bun.lock`, workflows, layouts, middleware, `worker.ts`, CSS,
   `public/**`; those follow rules 1 and 8. A diff with both page-reached code
   and unused code takes the larger width.
3. **Page-reached code**: width follows the pages `select-e2e` says are
   affected: one page's tests is 0, tests of two or more pages is 1, every test
   selected is 2 once `web/` is wide (rule 8). When `select-e2e` printed "No e2e
   test files yet", there is no selection to count: use the classification
   (`full` is 2 once wide, `none` is 0) and the reach rule above for `dep`
   files.
4. **CI-only changes** (workflows, scripts with no runtime effect): behaviour,
   ui and server are all 0. Width still follows classification (`web-verify.yml`
   is `full`, so width 2 once `web/` is wide; rule 8).
5. **Code copied from the Deno app with its tests passing** is scored on its
   diff from the original (`deno/`), width and depth alike: if it is a straight
   copy, the steps are 0; score only the differences.
6. **Docs-only or `none`-classified diffs** (`**/*.md`, `scripts/**` other than
   the selector, `plugins/**`, lint and fmt config): width 0, depth 0.
7. Tests alone don't add depth unless e2e assertions changed (behaviour). Unit
   tests for new code are part of that code's depth, not extra.
8. **Width is the larger of runtime reach and code reach** (decision 64).
   Runtime reach follows the pages. `web/` is narrow until Kasper calls it wide,
   and that date goes in decision 64. While narrow, runtime reach is capped at
   1: count the pages per rule 3 (one page's tests 0, two or more 1), and a
   `full` classification or every test selected counts as 1, never 2. Code reach
   is how much code the diff touches: one place 0, a few places or a couple of
   layers 1, all over (most layers, a repo-wide format or lint sweep) 2. Name
   both in the factors.
9. **Test-only plumbing gated off production** (an e2e reset or seeding endpoint
   that refuses outside previews, with no player-facing behaviour or UI) is
   depth 1 at most: its worst case is a red e2e run, not a player affected.

## Steps JSON

The steps JSON for step 3, exactly this shape:

```json
{
  "width": 0,
  "widthFactors": [
    "one new server/ module, no page imports it (reach: one module)"
  ],
  "behaviour": 0,
  "ui": 0,
  "server": 1,
  "depthFactors": ["new server/env.ts module, straightforward (1, not 2)"]
}
```

Each step is an integer 0, 1 or 2. Factors are short strings naming the files or
facts that drove a step; cite the rule when one applied. Keep the score, total
and verdict out of the JSON; the script computes them.
