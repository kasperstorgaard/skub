# Skub — web app

The Bun + Astro + Cloudflare app. Run everything here from `web/`. Repo-wide rules are in the root `CLAUDE.md`; the plan is in `docs/cloudflare-move/`.

`puzzles/` is the puzzle corpus, one Markdown file with an ASCII board each,
bundled at build. `candidates/` holds the authoring tool's unreleased boards.
Neither goes under `public/`.

## Commands

```bash
bun install --frozen-lockfile
bun run fmt          # Oxfmt owns all of web/
bun run check        # fmt:check + lint + typecheck + test + check:islands + check:starts + check:unused
bun run test         # bun test src scripts + node --test plugins (RuleTester refuses Bun; never e2e/)
bun run check:islands # at most one hydrated island per page (a page and the .astro files it imports)
bun run check:starts # every puzzle has its easy and medium starts
bun run check:unused # knip: no unused file or export; a test doesn't count as a use (`@lintignore <why>` only for grandfathered exports and store setup tests need, never new dead code)
bun run build        # production build
bun run check:size   # size budgets; run after build
E2E_BASE_URL=<url> bun run e2e   # Playwright, mobile + desktop-nojs
```

- Run `bun run lint --fix` twice: overlapping fixes need a second pass.
- Always `bunx --bun` for Oxlint, Oxfmt and Playwright; without `--bun` the shebang runs them on whatever Node is installed.
- Tests import `test` from `bun:test` (plugin tests use `node:test`) and asserts from `@std/assert` (JSR mirror via `.npmrc`).
- `@/` resolves to `src/` (tsconfig `paths`, as Astro documents).
- E2E tags: `@js-only`, `@desktop-only`, `@mobile-only`, `@nojs-only`, and `@offline`, which runs only on mobile Chromium: Playwright's WebKit can't load pages under `setOffline`.

## Unit tests

- `src/**/*_test.ts` hold only imports and top-level `test(...)` calls (no `describe`, fixtures or helpers), importing only `bun:test`, `@std/assert` and their own `.ts` module, which they must import (type imports are free).
- One assert per test, last statement; the act goes in a `const result = …` above it, never inside the assert; no type assertions except `as const`. Intent: source functions take narrow generic contracts (`<T extends Pick<Board, "walls">>`), so tests arrange only what they exercise.
- No mocks: unit tests skip `mock`/`spyOn`/`jest`/`setSystemTime`; e2e skips `.route*`/`.clock` (`setOffline` is fine). Exceptions need `// oxlint-disable-next-line skub/no-mocks -- <why>`; without a reason it fails lint.
- No component tests: no `*_test.tsx`, no `@testing-library`/`preact/test-utils`/`astro/container`/`@playwright/experimental-ct-*`.
- Every `src/game/` module with runtime exports has a sibling `_test.ts` (`game-has-test`).
- `src/` file names are kebab-case.
- `components/`, `layouts/` and `islands/` files have exactly one runtime export (types don't count), named after the file (`PuzzleCard` -> `puzzle-card.tsx`).
- `src/game/**` needs 100% line and function coverage per file, except those grandfathered in `bunfig.toml`; `game-has-test` plus a test importing its own module keep the rest measured.
- These are Oxlint rules (`plugins/skub.ts`), enforced by `bun run lint`.

## Layers

Each `src/` folder imports only the layers listed (`import type` is always fine; lint-enforced, `@/` across folders):

| Folder | May import |
| --- | --- |
| `game/` | game |
| `lib/` (client-safe) | lib, game |
| `server/` (env, cookies, auth) | server, lib, game, db |
| `db/` | db, server, lib, game |
| `client/` (signals) | client, game |
| `sw.ts` (service worker, built to `/sw.js`) | lib, game |
| `components/` | components, lib, game |
| `islands/` | islands, components, client, lib, game |
| `authoring/` (dev-only tool pages, injected by `integrations/authoring.ts`) | authoring, components, islands, layouts, lib, game, server |
| `pages/`, `layouts/`, `worker.ts`, `middleware.ts` | anything except `pages/` and `authoring/` |

Only `pages/`, `middleware.ts` and `db/` import `db/store.ts` (`skub/no-store-import`). `import/no-cycle` is on; complexity limits are Oxlint's defaults. A new rule grandfathers existing violations by file, in a list that only shrinks (see `docs/cloudflare-move/harness.md#grandfathering`). Every `oxlint-disable` in `src/` needs `-- <why>`.

## E2E

- Page tests: `src/pages/**/_e2e/*_test.ts` with their page objects beside them (Astro skips `_` dirs, `bun test` ignores `_e2e/`). One page, one `goto`, expects only at the end.
- Journeys: `e2e/*-journey_test.ts`, spanning pages, expects anywhere; keep them from repeating page tests.
- Page tests assert one outcome: one `expect`, plus at most one `toHaveURL` (`skub/e2e-single-expect`).
- No absence assertions in page tests or journeys: `.not.`, `toBeHidden()`, `toHaveCount(0)` (`skub/e2e-no-negative-matchers`); a real disappearance takes a reasoned disable.
- Locators are `getByRole` / `getByLabel` only (lint-enforced, page objects too).
- A failed or flaky attempt leaves its trace and screenshot in the CI artifact `e2e-test-results` (7 days): `gh run download <id>`, then `bunx playwright show-trace <trace.zip>`.
- Seed calls send `x-e2e-secret` only via Node `fetch` in `e2e/helpers.ts`, never `page.request`, `context.request` or `extraHTTPHeaders`: traces are public artifacts.
- `bun run select-e2e` prints the tests a branch can break (config: `e2e/blast-radius.config.ts`; unclassified files fail).
