# Step 0.5: the `web/` harness

Rollout [step 0.5](docs/cloudflare-move/rollout.md#05-rules-and-guardrails),
[decision 56](docs/cloudflare-move/decisions.md#56-pr-05-rules-and-guardrails-before-the-port).

## Problem

Step 1 copies `game/` and `lib/` into the new app. The rules and the tooling
that enforces them have to exist before that first commit, or the copy lands
unchecked and the guardrails get retrofitted.

## Approach

A bare `web/` toolchain, no app yet:

- `web/package.json`, `bun.lock`, `.npmrc` (JSR via `@jsr/*`) and
  `tsconfig.json` (TypeScript 7, `#/` → `src/`, `verbatimModuleSyntax`).
  Versions pinned to the [toolchain spike](docs/cloudflare-move/spikes/bun-toolchain.md#versions).
- Oxfmt owns all of `web/`. Oxlint, pinned, with Skub's JS plugin: a port of
  `deno/plugins/lint-imports.ts` (`#/` alias, two sorted import groups, autofix)
  plus the `game/` boundary rule (no server-only imports) and no `localStorage`.
  Its tests run on Oxlint's `RuleTester` under `node --test`: `RuleTester`
  refuses Bun, so CI sets up Node too. `game/` also bans `process.env` and
  `Deno.env`.
- `bun test` as the unit runner, `bun:test` imports, `@std/assert` from the JSR
  mirror.
- Unit tests held to shape by lint, on `src/**/*_test.ts`: top level is only
  imports and `test()` calls (0 fixtures, 0 helpers), imports only the test
  libs and the module under test (types aside), one assert per test and
  it comes last (AAA), and no type assertions. The last pushes source functions
  onto narrow generic contracts (`<T extends Pick<Board, "walls">>`), so a test
  arranges only the properties it exercises.
- Import direction by layer (`game` ← `lib` ← `server`/`db` ← `pages`;
  `components`, `islands`, `client` on the client side), cycles banned, and
  complexity limits, all through Oxlint's built-in rules. Type-only imports
  cross layers freely. Every disable comment says why.
- No mocks in unit or e2e tests; an exception is a disable comment that says
  why. No component tests, ever.
- A coverage gate: 100% lines and functions on `src/game/`, and every
  `src/game/` module has a sibling `_test.ts` (Bun only measures loaded files).
- Kebab-case file names. Components, layouts and islands have exactly one
  runtime export, named after the file (`puzzle-card.tsx` ↔ `PuzzleCard`);
  other folders hold topic-named modules.
- New rules grandfather today's violations by file; the lists only shrink.
- `@playwright/test` config with the two-project matrix (`mobile` WebKit JS on,
  `desktop-nojs` Chromium JS off), tag-based `grepInvert`, base URL from env. No
  tests yet: the suite is ported in step 2.
- E2E split into page tests (one page, `src/pages/**/_e2e/`, at most one `goto`,
  expects only at the end) and journeys (`e2e/`, span pages, expects anywhere,
  little overlap with page tests). Locators are role and label only, by lint.
- Today's blast-radius selection carries over: a change runs the nearest page
  tests of each affected route, plus every journey. The import graph comes from
  Bun's scanner instead of `deno info`.
- A CI job for `web/**`: Oxfmt, Oxlint, `tsc`, `bun test`. Build, budgets,
  preview and e2e join as the app gains them (step 2).
- `web/CLAUDE.md` with the commands.

The architecture rules rewrite (numbered, checkable rules, each naming its
enforcer) is the other half of step 0.5 and follows on this branch.

## Non-goals

- No Astro, no workerd, no `cloudflare.config.ts`: step 2.
- No copied `game/`/`lib/` code: step 1. The boundary rule is proven on
  fixtures only.
- No change to `deno/` or its CI.
