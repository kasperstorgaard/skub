# The high score store counts stars

Item 14 of [stars.md](docs/cloudflare-move/stars.md). Each level's best in the
HighscoreDO is stored with its number of stars beside the pioneer flag, where
it was stored as solve/perfect flags (and Flash) that were translated on read.

## Approach

- A migration adds `stars` and `pioneer` to `level_best`, backfills them from
  the old columns (an old Flash solve counts as one star) and recomputes the
  player totals from them, so the totals fold the old `flash` count into solves.
- Writes and reads of bests and totals use `stars` and `pioneer`. The old
  columns, `flash` included, stay in the schema, unread, until cleanup.
- The import and its `--check` write and compare the same ranks as before.

## Non-goals

Nothing a player sees changes: points, ranks, Stars and Pathfinders, ties. The
puzzle and player stores (items 12, 13) and the three-star top level (item 15)
are separate PRs.
