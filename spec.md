# Step 3: store

Rollout [step 3](docs/cloudflare-move/rollout.md#3-store). The new app gets its
store: the entity Durable Objects from
[decision 60](docs/cloudflare-move/decisions.md#60-store-entity-durable-objects-with-the-puzzle-as-the-record),
their schemas, the outbox and its alarm drain, the e2e reset, and the KV import.
The design is [design.md#store](docs/cloudflare-move/design.md#store). No page
uses the store yet (step 4), and the Deno app doesn't change.

## Approach

- **Typed helpers, no ORM.** SQL access is plain SQL in small typed functions
  per object (`insertSolution(exec, row)`), on a minimal
  `exec(sql, ...params)` interface. The same code runs on a DO's `storage.sql`
  and on in-memory `bun:sqlite`; no driver swap between prod and tests.
  Closes the "SQL access" open item (decision 63).
- **Store logic apart from the DO class.** Each object's schema and operations
  take an `exec` and live in `db/`; the DurableObject classes are thin shells
  that hold the `exec`, run migrations in the constructor, and call into them.
  Scenario tests run the operations on `bun:sqlite`, never a DO.
- **Migrations** are ordered SQL strings per object kind, tracked in a
  `schema_version` table (decision 47), run in the constructor inside
  `blockConcurrencyWhile`. `deleteAll()` drops the tables, so they run again
  after a reset.
- **The solve** is one PuzzleDO operation in one synchronous transaction:
  insert (unique on the client-made id, `ON CONFLICT DO NOTHING`), claim the
  path, compute stars from this player's rows with `game/` score functions,
  flag the row for the outbox, arm the alarm. It returns what the 303 needs for
  the score cookie.
- **Outbox** is generic: a flag on the record row, per-row attempts and last
  error, dead after N attempts (never deleted, revivable), back-off re-arm, and
  re-arm in the constructor while rows are pending. `alarm()` never throws.
- **Projections** (PlayerDO solves and best stars, HighscoreDO all-time) are
  idempotent on the solution id and monotonic: max, recomputed sums, upserts
  that only rise. Never increments.
- **Reached through `exports`**, never a named binding (decision 52); one store
  accessor reaches every object, and page code never names one.
- **Scenario tests, not query tests** (decision 16): the solve, dedup, path
  claim, star computation and outbox redelivery and dead-lettering each get a
  scenario ([harness](docs/cloudflare-move/harness.md#store-scenario-tests)).
  `src/db/**/*_test.ts` may import `bun:sqlite` besides `bun:test`,
  `@std/assert` and the own module.

## PRs, as one gh stack (bottom first)

Scope is 2^(1 + width + depth) ([rule 13](docs/cloudflare-move/rules.md)),
budget 8. New `db/` code is depth 2, so each PR is one module.

| #   | PR                                                                                                                          | Width                    | Depth                | Scope          |
| --- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------ | -------------------- | -------------- |
| 1   | This spec; decision 63 (typed helpers) closes the open item in design.md and rollout.md                                    | 0                        | 0                    | 2              |
| 2   | `db/sql.ts`: the `Exec` interface, the migration runner on `schema_version`; lint lets `db/` tests import `bun:sqlite`     | 0 (one module)           | 2 (new `db/` code)   | 8              |
| 3   | PuzzleDO store: schema and the solve (insert, dedup, path claim, stars, outbox flag), with its scenarios                    | 0                        | 2                    | 8              |
| 4   | Outbox drain: attempts, back-off, dead rows, redelivery, with its scenarios                                                 | 0                        | 2                    | 8              |
| 5   | PlayerDO store: profile, sessions, solves and best-stars projection, rated puzzles                                          | 0                        | 2                    | 8              |
| 6   | HighscoreDO store: the all-time projection                                                                                  | 0                        | 2                    | 8              |
| 7   | Auth objects (sub → player, legacy session → player) and RegistryDO (append-only players)                                   | 1 (two small modules)    | 1 (lookup tables)    | 8              |
| 8   | FeedbackDO store: the game-level inbox and its outbox                                                                       | 0                        | 2                    | 8              |
| 9   | DO classes, `exports` from `worker.ts`, `cloudflare.config.ts` declarations (`weur` hint), the store accessor, alarm wiring | 2 (config, worker)       | 2 (new wiring)       | 32, overrun to agree |
| 10  | E2E reset: preview-only `POST /api/e2e/reset` with `x-e2e-secret`, `deleteAll()` across objects found via the RegistryDO     | 0 (one endpoint)         | 2                    | 8              |
| 11  | KV import transform: backup JSONL → per-object batches (bots dropped, indexes deduped, scores rebuilt), pure and tested     | 0                        | 2                    | 8              |
| 12  | KV import delivery: the script and its endpoint, batched per PuzzleDO, profiles per player, chunked; counts checked         | 1 (script, endpoint)     | 1                    | 8              |

PR 9 may split once the classes exist (classes in `db/` first, then the config
and `worker.ts` exports at depth 0).

## Not in step 3

- The middleware: session cookie, legacy cookies, progress-cookie rebuild
  (step 4, with the first flow that needs them).
- Fan-outs (a first name onto earlier solves, login merge), with their flows
  (step 4).
- The weekly high-score merge across seven PuzzleDOs, with the high score flow
  (step 4).
- Seeding endpoints beyond the reset: written with the first flow test that
  needs one (step 4).
- Cron (next daily's PuzzleDO, import runs), backup and restore, OTLP
  (step 6).

## Kasper's setup

- Before PR 9: Workers Paid on the account (the Free plan's 100k rows written
  per day was hit during the spike).
- Nothing for PR 10: it uploads the existing `E2E_SECRET` GitHub secret to each
  preview beside `COOKIE_SIGNING_KEY`.
