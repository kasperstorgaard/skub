# Step 0.5: the north star as rules

Rollout [step 0.5](docs/cloudflare-move/rollout.md#05-rules-and-guardrails),
[decision 56](docs/cloudflare-move/decisions.md#56-pr-05-rules-and-guardrails-before-the-port).
Stacked on the harness PR, which built the enforcement.

## Problem

`architecture.md` describes the new app well but not checkably. Step 1 needs
rules a reviewer or a tool can hold a change to.

## Approach

- Rewrite `architecture.md` as numbered, checkable rules, each naming what
  enforces it: a lint rule, a build check, a unit test, an e2e test, or review.
  Rules that need app code (the DO only via `exports`, one island root per
  page, every write answers 303, the typed cookie registry) name their enforcer
  and the step that builds it.
- Pages have sub-states, not dialogs
  ([decision 59](docs/cloudflare-move/decisions.md#59-pages-have-sub-states-not-dialogs)):
  one state function per page, params only for independent sub-states
  (`?hint=1`), coupled ones derived from the board. `?dialog=` goes in `web/`.

## Non-goals

- No code. The Deno app and its `?dialog=` router are untouched.
