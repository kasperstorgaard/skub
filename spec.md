# Offline shows on every page

## Problem

Offline, a page looks as usual. The player only finds out what needs a
connection by tapping it.

## Approach

- The header's trophy and profile icons give way to an "Offline" button, which
  opens the offline dialog.
- What needs a connection is greyed, links and form buttons alike, and a tap
  opens the dialog instead of leaving the page.
- Markup is server-rendered and switched by CSS; the rest is in the guard, which
  loads only offline.
- What works offline is marked `data-offline-ok`.

## Non-goals

- Greying links that appear after the connection goes.
- Changing what works offline: a name or a solve saved from a server-rendered
  page still needs a connection.
- The offline puzzle page while the browser wrongly thinks it is online.
