# Hints used offline are counted

Item 11 of the [offline plan](specs/526-feat-offline-plan.md).

## Problem

A hint works offline, as the solver is on the device, but nothing remembers it.
The post that marks it used is lost, so a reload gives another one, and so does
opening the puzzle again once online. The offline puzzle page can't see a hint
used online either.

## Approach

- **A hint used offline waits like a solve does**, and is sent once the
  connection is back.
- **The offline puzzle page knows about used hints,** from the waiting ones and
  from the server's hint cookie. The page can now read that cookie. It only says
  "used", and the server still sets it.
- **The hint shows as soon as it is found.** It no longer waits for the post,
  which would add up to 5 seconds in a tunnel.
- **Only solves are mentioned.** "1 solve will be sent" and the logout dialog
  don't count hints.

The plan's smaller search budget offline is dropped: the search runs on the
device either way, so it would only take hints away from desktops.

## Non-goals

- Limiting hints more strictly. The allowance stays trust-based.
- Showing a waiting hint on the server's own pages: they know once it is sent.
