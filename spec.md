# Being offline shows in Home's header

A follow-up to offline Home ([plan](specs/526-feat-offline-plan.md), design.md
"Offline Home").

## Problem

The line saying you're offline sits in the page, above the title, and pushes the
game down. It reads as content rather than as the state of the page.

## Approach

- **It moves to the top left,** in the header beside the high score and profile
  icons, where other pages have their back link. It is small, with a crossed-out
  wifi icon.
- **It says less:** "You're offline.", and with solves waiting "1 solve will be
  sent when you're back online." "Most pages need a connection" goes: the dimmed
  links show it.
- **Back online,** the icon goes and the way onward shows in the same place.

## Non-goals

- The offline puzzle page: its top left holds the way back.
