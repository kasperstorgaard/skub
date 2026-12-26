# The day's puzzles open offline

PR 4 of the offline stack
([plan](specs/526-feat-offline-plan.md), design.md "Offline", decisions 55 and
77).

## Problem

Offline, every page is offline Home. The day's puzzles are picked, but none is
on the device.

## Approach

Every page lists the day's puzzles. Once the page is idle, and never on
Save-Data or a slow connection, it hands the list to the service worker, which
fetches the ones it doesn't have. When a puzzle page can't be reached, the
saved copy answers, whatever moves its URL holds.

- **Each listed puzzle carries a key** made from what its page is rendered
  from: the build, the player and their result on that puzzle. A page is on the
  device under its key, so a new name, theme, login, solve or deploy makes it
  one that's missing, and it is fetched again. There is nothing to invalidate.
- **Pages are saved as a fresh board at an explicit level**, never from what
  the player happened to visit.
- **The board starts from the address bar.** A saved copy is one document for
  every URL of its puzzle, so the board takes its moves and level from the
  address. A solved address counts as solved on arrival, or the page would
  save, reload and save again without end.
- **A saved page keeps its build's files**, as an open tab does. Pages from
  another build than the worker's aren't saved: the new worker is about to take
  over, with all its files.

A new day's set replaces the last. A board solved offline shows no dialog yet;
its URL keeps the solve, so reloading it online offers to save it.

## Non-goals

- Hung connections (PR 5), keeping earlier days (PR 6), offline Home's list and
  dimming (PR 7), queueing solves (PR 8).
- Dimming the level choice and the rating on a saved puzzle: a fresh board
  shows neither.
- Asking the browser to keep the storage. Firefox asks the player with a
  prompt, which is too much for pages that can be fetched again. It moves to
  PR 8, where solves are at stake.
