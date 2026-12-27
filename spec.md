# The next page loads as you press its link

Item 12, the last of the [offline plan](specs/526-feat-offline-plan.md).

## Problem

Every tap waits for a round trip before anything shows: about 170 ms on a decent
phone connection, 300 ms on a slow one.

## Approach

- **The page starts loading when its link is hovered or touched**, not when it
  is let go. On a phone that wins the length of the tap, about 90 ms. With a
  mouse the page is usually there already.
- **The service worker does it.** It already answers every page load, in every
  browser. The browsers' own way (Speculation Rules) does nothing on iPhones.
- **Never an old page.** Saving anything drops the page loaded ahead, and so do
  5 seconds.
- **Only pages that are safe to open.** Logout and "start a new puzzle" are plain
  links that change something, so a short list says which may load ahead.

This finishes offline play in `web/`, so both TODO items go.

## Non-goals

- Loading pages before any sign of interest, such as every card in view.
- Helping the very first page of a first visit: the worker isn't there yet.
- An e2e test: nothing on the page shows that it came early.
