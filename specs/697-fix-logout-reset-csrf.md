# Log out and draft reset are POSTs

## Problem

`/auth/logout` and `/puzzles/build/reset` changed state on a GET. Cookies are
`SameSite=Lax`, which still sends them on a cross-site top-level navigation, so
another site could log a player out (for an anonymous player, losing their
identity and history for good) or wipe their draft by sending them to the URL.

## Approach

Both routes answer POST only, so Astro's default origin check
(`security.checkOrigin`) refuses cross-site requests. The profile page's "Log
out" becomes a form button that looks like the link it replaces and works
without JS. With a service worker it still sends waiting solves first.

## Non-goals

- The legacy `deno/` app.
- Other GET routes.
