# Step 0.5: the north star as rules

Rollout [step 0.5](docs/cloudflare-move/rollout.md#05-rules-and-guardrails),
[decision 56](docs/cloudflare-move/decisions.md#56-pr-05-rules-and-guardrails-before-the-port).
Stacked on the harness PR, which built the enforcement.

## Problem

`architecture.md` describes the new app well but not checkably. Step 1 needs
rules a reviewer or a tool can hold a change to.

## Approach

- Rewrite `architecture.md` as numbered, checkable rules. A rule states an
  outcome a change could break, so another solid approach can satisfy it.
  Each names its enforcer, preferring construction (types, API, layout), then
  lint and typecheck, then a positive build check, then a test only where
  behaviour is the rule, then review. Unbuilt enforcers name their step.
- Move the current approach (mechanisms, spike outcomes, libraries, numbers)
  into a new, non-binding `design.md` that cites the rules it serves.
- Pages have sub-states, not dialogs
  ([decision 59](docs/cloudflare-move/decisions.md#59-pages-have-sub-states-not-dialogs)):
  one state function per page, params only for independent sub-states
  (`?hint=1`), coupled ones derived from the board. `?dialog=` goes in `web/`.

## Non-goals

- No code. The Deno app and its `?dialog=` router are untouched.
