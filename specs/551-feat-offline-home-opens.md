# Home opens offline

## Problem

Opening the app without a connection gives a nearly empty page, though puzzles
are on the device.

## Approach

- The worker keeps a copy of Home, as it keeps its other pages, and serves it
  when `/` can't be reached.
- The copy is stored under `/?offline`, so the server marks it: it shows the
  offline state whatever the browser says, without a dialog.
- Once online it sends what waits and loads the real Home.

## Non-goals

- Drawing Home's cards in the browser: a card that isn't on the device is
  greyed.
- Keeping other pages.
