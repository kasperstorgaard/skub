# "Play one more" comes from the day's puzzles

PR 3 of the offline stack
([plan](specs/526-feat-offline-plan.md), design.md "Offline set" and "Play
next", decisions 55 and 77).

## Problem

"Play one more" and Home's random card pick from every released puzzle, so no
device can hold the next one in advance.

## Approach

Each day a player gets a set: up to ten released puzzles they haven't solved,
plus the daily. A new player's unsolved onboarding puzzles come first, the rest
are random, and the tutorial is never in it. The server picks it on the first
page load of the day and keeps it in a signed cookie, so no store is read and
the next PR can save exactly these puzzles.

The recommendation keeps its order. Only its last step changes: it picks among
the set's unsolved puzzles, and among all of them once the set is solved. It
also never picks the puzzle being left, which a Flash or unsaved solve doesn't
record as played.

## Non-goals

- Saving the set on the device or listing it in the page.
- Choosing a new set on login or logout: solved puzzles are skipped anyway.
