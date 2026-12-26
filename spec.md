# The day's puzzles open offline

PR 4 of the offline stack
([plan](specs/526-feat-offline-plan.md), design.md "Offline", decision 78).

## Problem

Offline, every page is offline Home. The day's puzzles are picked, but none is
on the device.

## Approach

The plan was to save whole puzzle pages. Those carry the player's name, theme
and results, and link one build's files, so every deploy, theme or first solve
would make all of them out of date. The puzzle in them never changes. So the
device keeps the two apart:

- **A small file per puzzle**, fetched once and kept: deploys, themes and
  logins leave it alone. Released puzzles never change, so it is never fetched
  again. Unreleased ones aren't served.
- **One offline puzzle page**, the player's and the build's, kept and refreshed
  exactly as offline Home is. In the browser it takes the puzzle from the
  address, reads its file and shows the board the address describes.

Every page lists the day's puzzles. Once idle, and never on Save-Data or a slow
connection, it asks the service worker to fetch the files it lacks. When a
puzzle page can't be reached and its file is on the device, the offline puzzle
page answers. Any other page is still offline Home.

Online and without JS nothing changes: pages are the server's HTML. A board
solved offline shows no dialog yet; its URL keeps the solve, so reloading it
online offers to save it.

## What it changes in the plan

- PR 6 becomes: the other released puzzles arrive slowly while a page is open,
  about 15 a minute, unsolved first, with no cap.
- PR 7 can't list every puzzle on the device, so it shows a short list of
  unsolved ones.
- Asking the browser to keep the storage moves to PR 8, where solves are at
  stake. Firefox asks the player with a prompt, which is too much for files
  that can be fetched again.

## Non-goals

- Hung connections (PR 5), queueing solves (PR 8), hints offline (PR 11).
- Level choice and rating: the offline puzzle page shows neither.
