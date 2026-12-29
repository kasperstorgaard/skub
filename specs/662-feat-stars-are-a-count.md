# A solve's stars are a count in the code

Item 11, second half, of [stars.md](docs/cloudflare-move/stars.md).

## Problem

A solve's score holds its stars as a list of kinds (`solve`, `perfect`). A list
of kinds can't say 3, which item 15 (the top level gives three stars) needs.

## Approach

`Score` becomes `{ stars: number; pioneer: boolean }`: 0, 1 or 2 stars today,
where 1 is a solve and 2 a solve plus perfect. Everything that read the list now
reads the count: the drawn stars, the points, the rank and merge of two scores,
the progress cookie bits, the PostHog payload, the Deno import and the
translation at the store edge. The list of star kinds is gone.

Nothing a player sees or scores changes: same stars drawn, same points, same
stats, same cookie bits and version, same stored columns, same PostHog payload,
same import result.

## Non-goals

- Item 15: how many stars a solve earns stays as it is.
- Items 12 to 14: the stores still keep their columns; `db/stars.ts` still
  translates between them and the count.
