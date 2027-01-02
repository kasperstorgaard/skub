# The Deno app leaves the repo

## Problem

Since the switch on 2027-01-02, `skub.app` is the app in `web/`. The Deno app in
`deno/` is read-only and reaches no player, but the repo still carries it: its
code, its e2e suite, its CI and its agent guidance. Two things in `deno/` are
still in use: the puzzle corpus and the candidates, which `web/` reads across
the folder boundary.

## Approach

Step 8 of [the rollout](docs/cloudflare-move/rollout.md#8-cleanup), the part
that is about the repo:

- The puzzle corpus moves to `web/puzzles/` and the candidates to
  `web/candidates/`, with their history. Everything in `web/` that read them
  from `deno/` reads them there: the build, the authoring tool, the scripts, the
  e2e helpers and the CI path checks.
- `deno/` is deleted, with its e2e suite, its scripts and its workflows.
- The Deno-only skills and the Deno half of CLAUDE.md and the README go with
  it.
- `rollout.md` records what this closes and what is left.

A rollback needs no code from `main`: it is a Worker route and two settings in
the Deno Deploy console, and the deployed Deno app keeps running there until
Deploy shuts down. The code stays in git history.

## Non-goals

- Moving `web/` to the repo root, and the Worker's settings that follow from
  it. Its own PR.
- Removing the move's leftovers inside `web/`: the import, `/switch-check`, the
  legacy cookies (they stay through the rollback window), unread tables and
  columns.
- Moving `mission.md`, `rules.md`, `design.md` and `harness.md` up to `docs/`.
- Changing what the app does. No player sees a difference.
