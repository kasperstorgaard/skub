# Step 0.5: the north star as rules

Rollout [step 0.5](docs/cloudflare-move/rollout.md#05-rules-and-guardrails),
[decision 56](docs/cloudflare-move/decisions.md#56-pr-05-rules-and-guardrails-before-the-port).
Stacked on the harness PR, which built the enforcement.

## Problem

The north star described the new app well but not checkably, and it mixed
Kasper's rules with today's implementation choices. Step 1 needs rules a
reviewer or a tool can hold a change to, and room to change the design.

## Approach

- `rules.md`: Kasper's rules with Skub as the lens. Leanings first (modern web
  platform, Cloudflare's emerging tech, be bold), then twelve short rules, each
  with what it protects and what enforces it. Enforcement prefers construction,
  then lint and typecheck, then positive build checks, then tests where
  behaviour is the rule, then review.
- `design.md` becomes the north star: the app described as if it exists, held
  to the rules. `architecture.md` folds into it and goes.
- Pages have sub-states, not dialogs
  ([decision 59](docs/cloudflare-move/decisions.md#59-pages-have-sub-states-not-dialogs)):
  one state function per page, params only for independent sub-states
  (`?hint=1`), coupled ones derived from the board. `?dialog=` goes in `web/`.

## Non-goals

- No code. The Deno app and its `?dialog=` router are untouched.
