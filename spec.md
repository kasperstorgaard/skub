# The player store counts stars

Item 13 of [stars.md](docs/cloudflare-move/stars.md). A player's own solves are
stored with their number of stars beside the pioneer flag, where today the store
keeps a 0/1 column for solved and one for perfect and translates them on read.

## Approach

- A new migration on the PlayerDO adds a `stars` count to `solve` and backfills
  it from the old columns (a Flash row is one ordinary star). It is safe on a
  store that already holds data.
- A new solve is stored with its stars; the progress the cookie is rebuilt from
  reads the count and the pioneer flag instead of the old columns.
- The old columns, `flash` included, stay and are still written, unread, until
  cleanup. The import reaches the player store through the same write, so it
  stores and compares the same scores as before.

## Non-goals

- Items 12 and 14 (puzzle and high score stores), and item 15 (three stars on
  the top level): how many stars a solve earns does not change.
- Nothing a player sees changes: profile and home stats, cards, the progress
  cookie.
