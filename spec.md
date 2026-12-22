# A player who hits a missing page sees what happened

Rollout step 4: port the "Error and 404 pages" row of
`docs/cloudflare-move/parity.md` to `web/`, held to the e2e pinned on the Deno
app in the branch below.

## Approach

- Astro's `404.astro` and `500.astro` render one `ErrorView` (back header, the
  puck animation, title and message), with the same look and copy as Deno.
- The Deno test is copied into `web/`: four tests against Deno's five, since the
  no-JS variant is covered by the `desktop-nojs` project. Imports and the page
  object's `goto` are the other differences.
- The layout falls back to the default theme when middleware left no player, so
  a 500 caused by middleware still renders the page.

## Non-goals

- PostHog exception capture: `web/` has no server-side PostHog yet (rollout step
  6), so errors are not reported until then.
- Error details in dev: Astro's dev overlay shows them, and 500 copy stays
  generic in production.
- A 400 page: nothing in `web/` throws a 400 `HttpError`; bad requests answer
  with their own status.
