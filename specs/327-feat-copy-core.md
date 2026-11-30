# Step 1: copy the core into `web/`

Rollout [step 1](docs/cloudflare-move/rollout.md#1-copy-the-core). The new app
gets its own copy of `game/` and the portable parts of `lib/`, Bun-clean, with
every copied test passing under `bun test` and `bun run check` green. The Deno
app doesn't change.

## Approach

- **Copy once, then own it.** Files come over from `deno/game/` and `deno/lib/`
  as they are, Oxfmt reformats them, and the tests get the scripted swap
  (`Deno.test(` → `test(` plus `import { test } from "bun:test"`). The two tests
  that read files through Deno APIs switch to `node:fs`.
- **`game/` imports only `game/`.** The pure helpers `game/` uses from `lib/`
  (`compact-set`, `list`) move into `game/`. `deep-freeze` is dropped: the
  loader hands out a `structuredClone` of its cached puzzle instead. The cookie modules
  (`cookies`, `profile-cookie`, `progress-cookie`) and `signed-cookie` go to
  `server/`, taking the signing key and a `secure` flag as parameters (`profile-cookie` carries its own `User` type until `db/` exists); the env module
  itself is step 2 ([decision 40](docs/cloudflare-move/decisions.md#40-server-only-code-leaves-game-in-step-1)).
- **No disk reads.** `loader.ts` gets its puzzle source (manifest plus markdown
  by slug) and `isDev` through `configureLoader()` instead of reading
  `static/puzzles` and env; step 2 wires the build-time bundle from
  `../deno/static/puzzles` into it. `solver-queue.ts` gets `isDev`
  injected. `names.ts` uses a JSON import.
- **Grandfather, don't rewrite.** Copied code that breaks a step 0.5 rule (test
  shape, unit-test imports, coverage, complexity, `game-has-test`) is exempted by
  file in `.oxlintrc.json` / `bunfig.toml`, per
  [harness.md](docs/cloudflare-move/harness.md#grandfathering). Only the
  source changes above are made; behaviour stays the same.

## Not copied

Deno-, Fresh-, KV- or platform-bound modules, each belonging to a later step:
`lib/env` (step 2), `lib/kv-json` (step 3 writes its own decoder),
`lib/manifest`, `lib/shared-chunks`, `lib/theme-assets` and the `plugins/`-filled build stubs (step 2's bundle),
`game/candidate-store` (dev-only authoring, step 4), `lib/auth-cookie` and
`lib/user-cookie` (login and identity flows, step 4), `lib/email`, PostHog, tracking and tracing (step 6).

## Non-goals

- No fixes or refactors beyond what Bun and the layer rules force.
- No app, routes or build wiring (step 2).
