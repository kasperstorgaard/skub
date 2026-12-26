# You see when your solves are saved

PR 9 of the offline stack ([plan](specs/526-feat-offline-plan.md), design.md
"Writes" and "Offline solution dialog", decision 77).

## Problem

A solve made offline says "Saved on this device until it can be sent". Once it
is sent, the open dialog still says so, and its dashed stars never fill in.
Offline Home doesn't say that anything is waiting.

## Approach

- **The open dialog follows its own solve.** Whichever tab sends the queue tells
  the other open pages what was answered. When the dialog's solve is saved, the
  text turns to "Saved.", and a "See your stars" link takes the place of the
  dashed stars. It opens the usual celebration. Nothing reloads by itself: the
  player may be about to go on to the next puzzle.
- **A solve the server refuses** never turns to "Saved".
- **Offline Home counts what waits,** in its status line: "1 solve will be sent
  when you're back online." With nothing waiting, the line is as before.

The queue's own code does the telling, so a page that never queues loads nothing
more.

## Non-goals

- Stars worked out on the device: the server scores a solve.
- Hints in the count (PR 11 queues them).
- Refreshing other pages' progress after a send.
