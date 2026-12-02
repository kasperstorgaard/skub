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
  that hold the `exec`, migrate on the first write, and call into them.
  Scenario tests run the operations on `bun:sqlite`, never a DO.
- **Migrations** are ordered lists of statements per object kind, tracked in a
  `schema_version` table (decision 47). They run on an object's first write,
  never in the constructor or on a read: creating tables creates storage, and
  no GET may mint a store object (rule 4; a legacy `user_id` with no imported
  record "mints no store object"). The DO shell answers a read on an object
  without `schema_version` with empty, before any store operation runs, so
  store modules don't check it themselves. A delete (logout's `unlink`, a
  session delete) on such an object is a no-op too: only a write that adds
  data migrates. Each write runs
  `migrate` first inside its `transactionSync` (a no-op once current), so a
  seeded row such as the PlayerDO's registration exists only for objects that
  were written. `deleteAll()` drops the tables, so the next write migrates
  again. The DO shell composes each kind's migrations with `outboxMigration`.
- **The solve** is one PuzzleDO operation in one synchronous transaction:
  insert (unique on the client-made id, `ON CONFLICT DO NOTHING`), claim the
  path, compute stars from this player's rows with `game/` score functions,
  flag the row for the outbox. It returns what the 303 needs for the score
  cookie. The `db/` operation is pure on `exec`; the DO shell arms the alarm in
  the same synchronous turn (`setAlarm`, no awaited `getAlarm` first).
- **Outbox** is generic: a flag on the record row, per-row attempts and last
  error, dead after N attempts (never deleted, revivable), back-off re-arm, and
  re-arm in the constructor while rows are deliverable (only on a migrated
  object; the check is a read). `alarm()` never throws.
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
budget 8. No page reaches `db/` yet, so its width comes from reach: one module
is 0. Logic goes in `db/` at width 0 and depth 2 (scope 8); anything with full
blast radius (`worker.ts`, `cloudflare.config.ts`, `src/pages/api/**`, the
workflow) is thin wiring at depth 0. While `web/` has one page, width is at
most 1 (decision 64), so that wiring scores 4.

| #   | PR                                                                                                                                  | Width | Depth | Scope |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- | ----- | ----- | ----- |
| 1   | This spec; decision 63 (typed helpers) closes the open item in design.md and rollout.md                                             | 0     | 0     | 2     |
| 2   | `db/sql.ts`: the `Exec` interface, the migration runner on `schema_version`; lint lets `db/` tests import `bun:sqlite`              | 0     | 2     | 8     |
| 3a  | PuzzleDO solve: schema, insert, dedup, path claim, stars, outbox flag, with its scenarios                                           | 0     | 2     | 8     |
| 3b  | PuzzleDO feedback: one append-only row per submission (rating and/or message, as in Deno), the latest rating per player read from it | 0     | 2     | 8     |
| 4   | Outbox drain: attempts, back-off, dead rows, `alarm()` never throws; scenario: a failing delivery goes dead after N                 | 0     | 2     | 8     |
| 5   | PlayerDO store: profile (incl. editor draft, linked `sub`), sessions, solves and best-stars projection, rated puzzles; scenario: a redelivered projection changes nothing | 0 | 2 | 8 |
| 6   | HighscoreDO store: the all-time projection                                                                                          | 0     | 2     | 8     |
| 7a  | Auth objects: sub → player, legacy session → player                                                                                 | 0     | 2     | 8     |
| 7b  | RegistryDO: append-only players                                                                                                     | 0     | 2     | 8     |
| 8   | FeedbackDO store: the game-level inbox, rows flagged for the outbox                                                                 | 0     | 2     | 8     |
| 9a  | DO classes in `db/`: thin shells that migrate on first write inside `transactionSync`, arm and drain the alarm                       | 0     | 2     | 8     |
| 9b  | Store accessor in `db/`: reaches every object through `exports`, the PuzzleDO with `locationHint: "weur"`                           | 0     | 2     | 8     |
| 9c  | Wiring: classes exported from `worker.ts`, declared in `cloudflare.config.ts`                                                       | 1     | 0     | 4     |
| 10a | E2E reset in `db/`: `deleteAll()` on PuzzleDOs by bundled slug, players from the RegistryDO, their auth objects from each profile's `sub` and sessions, then the singletons; each object re-migrates (or aborts) after `deleteAll()` | 0 | 2 | 8 |
| 10b | `POST /api/e2e/reset`: preview-only, `x-e2e-secret`; the workflow uploads `E2E_SECRET` and calls it before the suite                | 1     | 0     | 4     |
| 11a | Import transform, puzzles: backup JSONL → per-PuzzleDO batches (bots dropped, the four solution indexes deduped, ratings, feedback) | 0     | 2     | 8     |
| 11b | Import transform, players: profiles (every non-bot `user`, profile-only anonymous ones too), editor drafts, `auth` sub → player, sessions, legacy sessions; scores rebuilt | 0 | 2 | 8 |
| 12a | Import apply in `db/`: idempotent batch writes per object (`ON CONFLICT DO NOTHING` on ids), projections through the outbox        | 0     | 2     | 8     |
| 12b | `POST /api/import` and the script: chunked upload behind an `IMPORT_SECRET` bearer; done when totals match and a second run changes nothing | 1 | 0 | 4 |

- 10b and 12b count as depth 0 only if the handler stays a few lines over
  `db/`. If either grows beyond that, it splits or states its overrun.
- The import endpoint is the one entry point to production data before the
  switch. It writes only through the idempotent apply, so a replay is
  harmless. The step 6 import cron runs the same transform and apply inside the
  Worker, so 11a, 11b and 12a run in workerd, not only in the script.
- The reset misses a player whose PlayerDO outbox hasn't reached the RegistryDO
  yet. Preview-only, so accepted.
- The DO shells (9a) re-arm from the outbox's own next-run query, never from
  "any pending row" (dead rows stay pending). They call `setAlarm` straight
  after the drain with no await between, leave the alarm alone when nothing is
  due (no `deleteAlarm`, which could drop one a concurrent write armed), and
  put a timeout on each cross-object delivery.
- One `pending` flag can feed several targets (a solve: PlayerDO and
  HighscoreDO; feedback: the email and rated puzzles), so a partial failure
  redelivers to all. Projections absorb that; the email sends with the row id
  as its idempotency key.
- Email delivery (FeedbackDO and puzzle feedback through Resend) is an outbox
  target added with the feedback flow in step 4. Until then those rows stay
  pending. Bare ratings are emailed too, as in Deno. The import writes
  historical feedback as already delivered (`pending = 0`), so nothing old is
  emailed again. A restore (step 6) re-flags record rows for the projections
  only, never for email targets: Resend honours idempotency keys for about a
  day, so a re-flagged feedback row would be emailed again. Puzzle feedback's
  email "Page:" line is the puzzle's own URL, from the slug; only game-level
  feedback stores a page.

## Not in step 3

- The middleware: session cookie, legacy cookies, progress-cookie rebuild
  (step 4, with the first flow that needs them).
- Fan-outs (a first name onto earlier solves, login merge), with their flows
  (step 4).
- The weekly high-score merge across seven PuzzleDOs, with the high score flow
  (step 4).
- Feedback email through Resend, with the feedback flow (step 4).
- Seeding endpoints beyond the reset: written with the first flow test that
  needs one (step 4).
- Cron (the next daily's PuzzleDO, import runs), backup and restore, OTLP
  (step 6).

## Kasper's setup

- Before 9c: Workers Paid on the account (the Free plan's 100k rows written
  per day was hit during the spike).
- Nothing for 10b: it uploads the existing `E2E_SECRET` GitHub secret to each
  preview beside `COOKIE_SIGNING_KEY`.
- Before 12b runs against `next.skub.app`: an `IMPORT_SECRET` Worker secret.
