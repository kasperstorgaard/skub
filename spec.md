# Step 2: skeleton

Rollout [step 2](docs/cloudflare-move/rollout.md#2-skeleton). The new app boots
on workerd: Astro 7 + Preact + `@astrojs/cloudflare` 15 behind `cf`, one bare
page, the env module, the puzzle bundle, styles and static assets, size
budgets in CI, and a preview per branch with `web/`'s e2e running against it.
The Deno app doesn't change. No store (step 3), no ported pages (step 4).

## Approach

- **Boot first, then wire.** One placeholder page proves the stack (dev and
  build in workerd, one Preact instance, adapter's `SESSION`/`IMAGES` off, no
  `wrangler.*`). Everything after hangs off it. Versions and gotchas come from
  [spikes/astro-workerd.md](docs/cloudflare-move/spikes/astro-workerd.md) and
  the `spike/astro-workerd` branch.
- **Env read in one place.** `server/env.ts` reads the Worker env and exports
  the app-environment flag (`development` | `preview` | `production`), the
  cookie signing key (the Worker secret `COOKIE_SIGNING_KEY`, the same value as
  the Deno app; `"skub-dev-cookie-signing-key"` in development only) and
  `secure` (everything but development). `game/` never reads it.
- **Puzzles bundled at build time.** `configureLoader` stays: a `server/`
  module builds the `PuzzleSource` from `../deno/static/puzzles` with
  `import.meta.glob(…, { query: "?raw", eager: true })` and configures the
  loader once, with `isDev` from the env module. `game/` stays pure and its
  tests need no generation step; dev picks up authoring edits through Vite.
- **Styles copied once.** `deno/styles/` (tokens, buttons, switch, fonts, and
  the non-retro themes: skub, dracula, acid, catppuccin, solarized-light, ember,
  high-contrast) are copied into `web/`; `themes_test` reads the copy, so
  `web/` no longer reads anything from `deno/` but the puzzle corpus.
- **Budgets measured.** `scripts/check-css.ts` is ported (≤ 16 KB gz entry,
  ≤ 6 KB per theme, no unresolved `var(--…)`) beside a JS check (≤ 25 KB gz
  home, ≤ 40 KB puzzle page once it exists), both failing the CI build.
- **A preview per branch.** CI deploys `cf previews deploy --preview-name
  <branch>` and runs `web/`'s e2e (the blast-radius selection) against it.
  The job passes when skipped, like `verify-web`, so it can be a required
  check. Production deploys from `main` to the Worker's workers.dev URL; no
  custom domain until step 6.

## Carryovers from step 1

- **Loader source:** kept as `configureLoader`, wired by the puzzle-bundle PR.
- **`themes_test`** points at `web/`'s copy of the theme CSS (styles PR).
- **`solver-queue.ts`** is dropped: the solver runs only in the browser
  ([design](docs/cloudflare-move/design.md#solver)). `SolveRequest` and the
  state budgets move to `solver-worker.ts`; the budgets change to design.md's
  with the hints flow in step 4.
- **Deno cookie fixtures:** `progress` and `profile` cookies written by the
  Deno app with the dev key, as literals in `server/` tests, decoding to the
  same values and round-tripping.
- **Env module:** as above.
- **Split type imports** are merged only in files a PR touches anyway.

## PRs, as one gh stack (bottom first)

Scope is 2^(1 + width + depth) ([rule 13](docs/cloudflare-move/rules.md)),
budget 8.

| # | PR | Width | Depth | Scope |
| - | -- | ----- | ----- | ----- |
| 1 | This spec; drop `solver-queue.ts` | 0 | 0 | 2 |
| 2 | Deno cookie fixtures | 1 (two `server/` modules) | 0 (tests only) | 4 |
| 3 | Boot: Astro, adapter, `cloudflare.config.ts`, `worker.ts`, placeholder page, `astro build` in CI | 2 (config) | 0 (no behaviour) | 8 |
| 4 | Env module and secrets | 0 | 1 | 4 |
| 5 | Puzzle bundle wired into the loader; the placeholder page links today's puzzle | 1 | 1 | 8 |
| 6 | Styles, Tailwind 4, fonts and static assets | 2 (global CSS) | 0 (copied) | 8 |
| 7 | CSS and JS size budgets in CI | 0 | 1 | 4 |
| 8 | Per-branch preview, e2e job against it, a smoke test, production deploy from `main` | 2 (workflow) | 0 | 8 |

## Not in step 2

- The store, the e2e reset and the seeding endpoints (step 3).
- Ported pages and their e2e tests (step 4).
- The `flash`, `flash_explained` and `hint_count` cookies' carry-over: decided
  before the flash and hint flows in step 4.
- `next.skub.app`, cron, OTLP (step 6).

## Open

- E2E port scope: plumbing and a smoke test now, flow tests with their flows
  (step 4), or the whole suite now.
- Preview mechanism: CI runs `cf previews deploy` and the e2e (Workers Builds
  only for `main`), or Workers Builds for every branch.
