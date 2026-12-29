# The puzzle store counts stars

Stars.md item 12. A solve in the puzzle store is stored with its number of
stars beside its pioneer flag, where it had a flag for solved and one for
perfect, translated back to kinds on every read.

## Approach

- A new puzzle-object migration adds `stars` and `pioneer` and backfills them
  from the old columns: stars is a solve (or an old Flash solve, which reads as
  one) plus perfect; pioneer is the old `first`. Defaults are 0, so it is safe on
  a store that already holds data.
- Writes (a solve, the import) fill both the new and the old columns. Reads,
  the best-solve ranking and the pioneer-aware queries use only the new ones.
- Translators between a score and the count sit beside the existing ones in
  `db/stars.ts`; the score itself is unchanged.

## Non-goals

- Nothing a player sees or scores changes; no player's stars or points move.
- The old columns, `flash` included, stay and are still written; a later PR
  drops them.
- The player and high score stores (items 13, 14), and how many stars a solve
  earns (item 15).
