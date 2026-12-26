# Home opens offline

The first PR of the offline stack,
[the plan for rollout step 5](specs/526-feat-offline-plan.md).

## Problem

A player who has visited Skub and then loses the connection gets a browser error
on every page.

## Approach

A small hand-written service worker stores the build's assets and offline Home,
which is Home with a line saying the player is offline. Online, every page still
comes from the server. When a page can't be reached, the worker serves offline
Home at the requested URL. When a form can't be sent, it redirects to offline
Home and keeps the page the form was on as the way back. It never queues or
replays a write.

The browser sends a page's request while the worker is still starting
(navigation preload), so online pages don't wait for it.

Offline Home carries the player's theme, stats, stars and the daily, so it is
fetched again on the next page after a write or a login or logout, and on the
first page of a new day. The note that it is stale lives in Cache Storage, so it
survives the worker being stopped. The fetch runs after the page is answered.

A deploy installs a new worker, which drops the previous build's assets. A tab
left open from before can then fail to load a part it hadn't loaded yet, as it
can today. Keeping those assets is the next PR.

Without JS there is no service worker and nothing changes.

The offline tests run on mobile Chromium. Playwright's WebKit runs the service
worker but fails every page load once offline, so Safari is checked by hand.

## Non-goals

- Timeouts: a hung connection waits as it does today.
- Puzzle pages offline, the list of puzzles, dimmed links and the return dialog.
- Queued solves.
- Offline support in the Deno app. The rollback fix is only added to the
  runbook.
