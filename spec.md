# Step 3: store

Rollout [step 3](docs/cloudflare-move/rollout.md#3-store). The new app gets its
store: the entity Durable Objects from
[decision 60](docs/cloudflare-move/decisions.md#60-store-entity-durable-objects-with-the-puzzle-as-the-record),
their schemas, the outbox and its alarm drain, and e2e on a fresh preview per
push. The KV import moves to step 6: basics before data. The design is
[design.md#store](docs/cloudflare-move/design.md#store). No page uses the store
yet (step 4), and the Deno app doesn't change.

## Approach

- **Typed helpers, no ORM.** SQL access is plain SQL in small typed functions
  per object (`insertSolution(exec, row)`), on a minimal `exec(sql, ...params)`
  interface. The same code runs on a DO's `storage.sql` and on in-memory
  `bun:sqlite`; no driver swap between prod and tests. Closes the "SQL access"
  open item (decision 63).
- **Store logic apart from the DO class.** Each object's schema and operations
  take an `exec` and live in `db/`; the DurableObject classes are thin shells
  that hold the `exec`, migrate on the first write, and call into them. Scenario
  tests run the operations on `bun:sqlite`, never a DO.
- **Migrations** are ordered lists of statements per object kind, tracked in a
  `schema_version` table (decision 47). They run on an object's first write,
  never in the constructor or on a read: creating tables creates storage, and no
  GET may mint a store object (rule 4; a legacy `user_id` with no imported
  record "mints no store object"). The DO shell answers a read on an object
  without `schema_version` with empty, before any store operation runs, so store
  modules don't check it themselves. A delete (logout's `unlink`, a session
  delete) on such an object is a no-op too: only a write that adds data
  migrates. Each write runs `migrate` first inside its `transactionSync` (a
  no-op once current), so a seeded row such as the PlayerDO's registration
  exists only for objects that were written. `deleteAll()` drops the tables, so
  the next write migrates again. The DO shell composes each kind's migrations
  with `outboxMigration`.
- **The solve** is one PuzzleDO operation in one synchronous transaction: insert
  (unique on the client-made id, `ON CONFLICT DO NOTHING`), claim the path,
  compute stars from this player's rows with `game/` score functions, flag the
  row for the outbox. It returns what the 303 needs for the score cookie. The
  `db/` operation is pure on `exec`; the DO shell arms the alarm in the same
  synchronous turn (`setAlarm`, no awaited `getAlarm` first).
- **Outbox** is generic: a flag on the record row, per-row attempts and last
  error, 3 attempts (after 5 s and 30 s) then the row stops: kept, pending,
  logged and replayable by a restore. A re-arm, and re-arm in the constructor
  while rows are deliverable (only on a migrated object; the check is a read).
  `alarm()` never throws.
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
workflow) is thin wiring at depth 0. While `web/` has one page, width is at most
1 (decision 64), so that wiring scores 4.

Each PR is one goal that can be described on its own, not a numbered part of a
larger one.

| PR   | Goal                                                                                                                                                                                                                                          | Width | Depth                        | Scope      |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ---------------------------- | ---------- |
| #348 | **The step 3 plan**: this spec; decision 63 (typed helpers)                                                                                                                                                                                   | 0     | 0                            | 2          |
| #349 | **Store code runs on one SQL interface**: `db/sql.ts`, `Exec` and the migration runner on `schema_version`                                                                                                                                    | 0     | 2                            | 8          |
| #351 | **A solve is recorded**: PuzzleDO schema, insert, dedup, path claim, stars, outbox flag                                                                                                                                                       | 0     | 2                            | 8          |
| #352 | **Puzzle feedback is recorded**: one append-only row per submission (rating and/or message, as in Deno), the latest rating read from it                                                                                                       | 0     | 2                            | 8          |
| #353 | **Records reach their projections**: the outbox drain, with attempts, back-off and dead rows                                                                                                                                                  | 0     | 2                            | 8          |
| #354 | **A player's record**: PlayerDO profile, sessions, logins, solves and rated-puzzles projections, registration                                                                                                                                 | 0     | 2                            | 8          |
| #355 | **The all-time high score**: HighscoreDO projection and rank reads                                                                                                                                                                            | 0     | 2                            | 8          |
| #356 | **Logins find their player**: one AuthDO directory, `sub` and legacy session → player (decision 65)                                                                                                                                           | 0     | 2                            | 8          |
| #357 | **Every player can be found**: the RegistryDO                                                                                                                                                                                                 | 0     | 2                            | 8          |
| #358 | **Game feedback is recorded**: the FeedbackDO inbox                                                                                                                                                                                           | 0     | 2                            | 8          |
|      | **The store runs as Durable Objects**: one thin class per object kind; migrate on first write inside `transactionSync`, answer unwritten reads with empty, arm and drain the alarm, deliver across objects                                    | 0     | 2                            | 8          |
|      | **The app reaches its store**: one accessor through `exports` (PuzzleDO with `locationHint: "weur"`), the classes exported from `worker.ts` and declared in `cloudflare.config.ts`                                                            | 1     | 2                            | 16, agreed |
|      | **E2E starts from an empty store**: every push deploys its own preview (`<branch-slug>-<short sha>`), so its Durable Object namespaces are new; the branch-named preview stays for humans; Cloudflare evicts the oldest previews at its limit | 1     | 0 (CI only, no runtime code) | 4          |

Width is the larger of runtime reach (0 while `web/` has one page) and code
reach
([decision 64](docs/cloudflare-move/decisions.md#64-width-is-the-larger-of-runtime-reach-and-code-reach)).
"The app reaches its store" spans `db/`, `worker.ts` and config and scores 16,
an overrun agreed up front (2026-12-02) rather than splitting it into halves.
The e2e change is CI only: width 1 (the workflows), depth 0 (no app code runs
differently), so 4.

- The DO classes re-arm from the outbox's own next-run query, never from "any
  pending row" (dead rows stay pending). They call `setAlarm` straight after the
  drain with no await between, leave the alarm alone when nothing is due (no
  `deleteAlarm`, which could drop one a concurrent write armed), and put a
  timeout on each cross-object delivery.
- One `pending` flag can feed several targets (a solve: PlayerDO and
  HighscoreDO; feedback: the email and rated puzzles), so a partial failure
  redelivers to all. Projections absorb that; the email sends with the row id as
  its idempotency key.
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

- The middleware: session cookie, legacy cookies, progress-cookie rebuild (step
  4, with the first flow that needs them).
- Fan-outs (a first name onto earlier solves, login merge), with their flows
  (step 4).
- The weekly high-score merge across seven PuzzleDOs, with the high score flow
  (step 4).
- Feedback email through Resend, with the feedback flow (step 4).
- Seeding endpoints: written with the first flow test that needs one (step 4).
- The KV import, its cron and the backup (step 6): basics before data. Its reads
  and writes run inside the Worker, from the bucket, so it needs no import
  endpoint or script. Notes for it: imported feedback lands as already delivered
  (`pending = 0`); an imported player's registration time is the import time;
  the registry's legacy flag only rises; Deno's stored `first` flag is copied as
  is (never re-derived by replaying solves), and imported solutions take their
  time from the Deno ulid.
- Cron (the next daily's PuzzleDO), restore, OTLP (step 6).

## Kasper's setup

- Before production traffic (step 7): Workers Paid on the account. Previews and
  e2e fit the Free plan (100k rows written per day, hit only by the spike's
  benchmarks).
- Preview cleanup: none of our own; Cloudflare evicts the least recently
  deployed preview at its limit.

## Status (2026-12-03)

Every goal in the table has a PR, #348 to #361, as GitHub stack #350 (bottom
#348 → top #361). All passed review once. The SQL-native rework (decision 65)
then changed eight of them; their re-reviews were running when this was written:

- #351 solve and #352 feedback: one reviewer.
- #354 player and #355 high score: one reviewer. Open question: no test covers a
  three-way tie on points, first and perfect in `readRank`.
- #356 AuthDO, #359 objects, #360 reach, #361 e2e previews: one reviewer.

Check each PR's latest review on GitHub before merging; fix what they raise,
then sync the stack.

Verified at the top (#361): `bun run check` (561 tests) and `bun run build`
pass. Nothing has run in workerd or on a preview yet: the first runtime check is
the front page on the dev service once #360 lands (no workerd class errors), and
a fresh preview per push on the first e2e run.

### Working notes

- Web CI doesn't run on these PRs: `web-verify.yml` triggers only on PRs into
  `main`, and drafts skip it. Each PR is checked when it retargets `main`.
- Syncing the stack: rebase with `git rebase --update-refs` from the top branch
  in a scratch worktree, run `bun run check` and `bun run build` at the top,
  then `git push --force-with-lease`. A branch checked out in another worktree
  (e.g. `icy-puma`) is silently skipped by `--update-refs`; push it by SHA
  (`git push --force-with-lease=<branch>:<old> origin <sha>:refs/heads/<branch>`)
  and reset that checkout to the remote.
- `icy-puma` has `feat/store-feedback` checked out at the old `ee2c4444`; the
  remote is `4341388f`. Run `git reset --hard origin/feat/store-feedback` there.
- A stash `e313deaa` ("WIP on main") in `~/code/skub` holds old root `static/`
  files; not made by this work. Apply or drop it.
- Subagents work in scratch worktrees, never run `git stash`, never check out
  branches in `icy-puma`, never start servers.

### Next

1. Act on the re-reviews, then sync.
2. Kasper merges the stack (his call on timing and batching).
3. Step 4, pages by flow. Wired there, not here: feedback rows as an outbox
   source (email and rated puzzles), the name fan-out to the HighscoreDO, the
   middleware (session and legacy cookies), the weekly high score (a "best
   solution per player" query over seven PuzzleDOs), seeding endpoints.
4. Step 6 notes are under "Not in step 3".
