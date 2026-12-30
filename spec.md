# Nothing in the new app's code mentions Flash

Intent: the last of the Flash removal in `web/` (after #655, #656, #658, #663,
#664 and #666). The stores hold no Flash any more; this PR makes the code say
the same, with no migration.

- `game/` stops knowing Flash: a solve's score has no Flash branch, stored
  progress has no Flash list, and the puzzle store passes no Flash flag.
- An old progress cookie that carries the Flash bit still reads: the bit is
  ignored, so that puzzle shows no star until it is solved again. No cookie
  version bump.
- Comments that narrated Flash are gone, and the docs record the removal.

Non-goals: the parser still ignores `flashStart`, old migrations still name the
column, and the importer of the old Deno backup format still skips Flash rows.
