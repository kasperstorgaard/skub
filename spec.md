# A visitor who hits a missing page is covered by e2e

Rollout step 4 ("E2E first for uncovered flows"): the "Error and 404 pages" row
in `docs/cloudflare-move/parity.md` has no e2e on the Deno app, so porting it to
`web/` would have nothing to hold the port to. This pins the core outcome on the
Deno app first.

## Pinned

- An unknown URL shows "Page not found" and its message, with a 404 status.
- The back link on that page goes home.
- The same without JS (server-rendered).

## Non-goals

- 400 and 500 pages: a player can't reach them without a broken request or a
  server fault.
- PostHog exception capture and the dev-only error details.
- App changes.
