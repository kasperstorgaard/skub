# A solve made offline is kept and sent

PR 8 of the offline stack
([plan](specs/526-feat-offline-plan.md), design.md "Writes" and "Offline
solution dialog", decisions 77 and 78). It comes before 5, 6 and 7: offline play
works, so a lost solve is the biggest gap left.

## Problem

Solve a puzzle offline and nothing happens: no dialog, and the solve only lives
in the page's address. Leave the page and it is lost.

## Approach

**The page keeps the solve until the server has it.** The shared submit helper
writes the solve to a small queue on the device, sends it, and takes it out once
it is answered. No answer within about 5 seconds counts as offline, because
tunnels hang rather than fail.

- **Sending:** the queue goes out when a page opens, comes back into view or
  gets its connection back, oldest first. One tab sends at a time, one solve at
  a time, as each answer rewrites the whole progress cookie.
- **Exactly once:** a solve carries an id made on the device, so sending it
  again after a lost answer is the same solve. An answer clears it, a refusal
  (4xx) drops it, and no answer or a server error (5xx, 429) keeps it. One the server
  keeps failing on doesn't hold up the rest.
- **The service worker isn't involved** in sending: a waiting solve goes out just
  as an online one does. A browser without one queues nothing, as its pages
  wouldn't send the queue; a solve there works as it did.

**The player gets a dialog in place:** "Solved!", "Saved on this device",
placeholder stars, "Next puzzle" and "More puzzles". Next puzzle is one of the
day's unsolved puzzles that is on the device; without one, only "More puzzles"
shows. On the offline puzzle page every solve gets it, a repeated one too.

The browser is asked to keep the site's storage when a solve is first queued.

At a rollback to the Deno app, waiting solves stay on the device and are sent
when the player next opens the new app.

## What it changes in the plan

Sending waiting solves before a login or logout becomes its own PR, right after
this one. Until then a logout with solves waiting gives them to the new player.

## Non-goals

- Players without a name (PR 10): they still get no dialog offline, and their
  solve stays in the address.
- "Saved on this device" turning into "Saved", and the count on Home (PR 9).
- Hints (PR 11).
