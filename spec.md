# Offline is a dialog

## Problem

Offline Home is a second version of Home, and a tap that needs a connection
moves the player there, away from what they were doing.

## Approach

- A link that can't open offline opens a dialog over the page: offline, what is
  on the device, "Play a puzzle" and "Close".
- A nearly empty `/offline` page shows the same dialog where there is no page to
  stay on: opened or reloaded offline, a page that fails or hangs, a form that
  can't be sent. It goes on by itself once online.
- The dialog is server-rendered and inert until a script opens it, so no page's
  JS grows.

## Non-goals

- The offline icon in the header, and greying out links and buttons: the next
  PR.
- Changing what works offline.
