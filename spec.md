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
- **Env read in one place.** `server/env.ts` resolves the raw inputs into the
  app-environment flag (`development` | `preview` | `production`), the cookie
  signing key (the Worker secret `COOKIE_SIGNING_KEY`, the same value as the
  Deno app; `"skub-dev-cookie-signing-key"` in development only) and `secure`
  (everything but development). It fails closed: outside development a missing
  secret throws. Development is Vite's `import.meta.env.DEV`; preview vs
  production is an `APP_ENV` var that `cloudflare.config.ts` sets from
  `ctx.isPreview` (true under `cf previews deploy`). A thin reader passes
  `cloudflare:workers` env into it, landing with its first caller (PR 5).
  `game/` never reads it.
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
- **A preview per branch.** A CI job deploys `cf previews deploy
  --preview-name <branch>`; the e2e job depends on it and runs `web/`'s
  blast-radius selection against the preview. Workers Builds only deploys
  `main`. The e2e is the shared helpers on `@playwright/test` plus a smoke test
  on the placeholder page; flow tests come with their flows (step 4) and the
  seeding endpoints with the store (step 3). The e2e job passes when
  skipped, like `verify-web`, so it can be a required check. Production deploys from `main` to the Worker's workers.dev URL; no
  custom domain until step 6.

## Carryovers from step 1

- **Loader source:** kept as `configureLoader`, wired by the puzzle-bundle PR.
- **`themes_test`** points at `web/`'s copy of the theme CSS (styles PR).
- **`solver-queue.ts`** is dropped: the solver runs only in the browser
  ([design](docs/cloudflare-move/design.md#solver)). `SolveRequest` moves to
  `solver-worker.ts`; the old state budgets go, and design.md's arrive with
  the hints and editor flows in step 4.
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
| 1 | This spec and the e2e-scope doc fix; drop `solver-queue.ts` | 0 | 0 | 2 |
| 2 | Deno cookie fixtures; the progress cookie takes the manifest | 1 (two `server/` modules) | 1 (a `server/` signature) | 8 |
| 3 | Boot: Astro, adapter, `cloudflare.config.ts`, `worker.ts`, placeholder page, `astro build` in CI | 2 (config) | 0 (no behaviour) | 8 |
| 4a | `APP_ENV` var and `COOKIE_SIGNING_KEY` secret declared | 2 (`cloudflare.config.ts`) | 0 | 8 |
| 4b | Env module | 0 (one module) | 2 (new `server/` code) | 8 |
| 4c | Temporal polyfill in `worker.ts` | 2 (`worker.ts`, lockfile) | 0 | 8 |
| 5 | Puzzle bundle and env reader wired into the loader; the placeholder page links today's puzzle | 2 (page-reached `server/**` is `full`) | 2 (new `server/` code) | 32, overrun agreed |
| 6 | Styles, Tailwind 4, fonts and static assets | 2 (global CSS) | 0 (copied) | 8 |
| 7 | CSS and JS size budgets in CI | 2 (workflow) | 0 (CI only) | 8 |
| 8a | Front-page smoke e2e test | 0 (one page) | 1 (new e2e assertions) | 4 |
| 8b | Per-branch preview and the e2e job against it | 2 (workflow) | 0 (CI only) | 8 |

## Not in step 2

- The store, the e2e reset and the seeding endpoints (step 3).
- Ported pages and their e2e tests (step 4).
- The `flash`, `flash_explained` and `hint_count` cookies' carry-over: decided
  before the flash and hint flows in step 4.
- `next.skub.app`, cron, OTLP (step 6).

## Kasper's setup

- Now: a Paseo `dev` service for `web/` (`astro dev` on Node 22).
- Before PR 8: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and a random
  preview-only `COOKIE_SIGNING_KEY` as GitHub secrets (never the production
  key: a preview runs any branch's code); CI uploads it to each preview with
  `cf previews deploy --secrets-file`. The Workers Builds connection for
  `main`, with build watch paths `web/**` and `deno/static/puzzles/**`: the
  corpus is bundled at build time, so a puzzle-only merge must redeploy.
- After PR 8's first production deploy: `cf workers secrets update` for
  `COOKIE_SIGNING_KEY` on the `skub` Worker, with the Deno Deploy value.
