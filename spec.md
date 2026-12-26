# A hung connection doesn't leave you waiting

PR 5 of the offline stack ([plan](specs/526-feat-offline-plan.md), design.md
"Navigation", decisions 35 and 78).

## Problem

In a tunnel a request often hangs instead of failing. The service worker only
steps in on a failure, so the player looks at a blank or frozen page for as long
as the browser keeps trying.

## Approach

- **After 3 seconds a page counts as out of reach** and its stand-in is served,
  as when the request fails: the offline puzzle page for a puzzle on the device,
  offline Home for the rest. With no stand-in stored, the wait goes on.
- **One limit, not two.** The plan had ~400 ms for a fresh board. That was
  agreed when the stand-in was a copy of the same page. The offline puzzle page
  has no level button and no rating, and doesn't open at the player's level, so
  a slow connection that works shouldn't lead there.
- **A second try waits.** "Continue where you were going" has no limit, so a
  connection that is always slow still gets the player there.
- **Login and logout, and forms, get no limit.** The server may be halfway
  through them, and a second try could fail or do it twice.
- **Offline Home keeps looking for the connection,** every 5 seconds: after a
  hang the browser may never report being back online.

## Non-goals

- A page that starts to arrive and then stalls.
- Sending waiting solves on a timer: the next page sends them.
