# The Flash switch lands on a level

Levels stack item 9, part 3 ([levels.md](docs/cloudflare-move/levels.md)).

## Problem

Flash plays a shorter board through `?variant=flash`, scored and stored as its
own kind. Levels now do the same job, scored at their level, so Flash should
hand its players to the level its start maps to, until Flash is removed.

## Approach

`getFlashLevel(minMoves, flashStart)` maps the moves left after Flash's start to
easy or medium (7 or more left is medium, fewer is easy, 4 included; never
hard). The Flash dialog's "Try it", the switch, and the remembered mode on the
bare URL (`flash_on`, which still just remembers that Flash is on) all land on
`?level=<mapped>`. A Flash solve is then a solve at that level, scored and
stored as part 2 does.

The level has to exist: a puzzle with no start for the mapped level (the 5 and 6
move ones, where it is the authored board) has nothing to land on, so the Flash
tool is not offered there. The switch is lit, and the dialog explains Flash,
while the Flash level's board is played. `?variant=flash` keeps parsing for old
links and goes in item 10.

## Non-goals

- Old-link redirects (item 10), the picker, the level label, Flash's removal
  (`flash_on`, the dialog and `POST /puzzles/[slug]/flash`, item 12).
