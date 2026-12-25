# Flash is gone

Item 12 of the levels stack (`docs/cloudflare-move/levels.md`). The level picker
is now the only level choice, so Flash's switch, dialog and nudge have nothing
left to do. web/ drops them.

## Approach

- Delete the Flash dialog (`?flash=1`), the stuck-player nudge, the toolbar
  switch, `POST /puzzles/[slug]/flash`, the `flash_on` and `flash_explained`
  cookies with the bare-URL redirect, the landing helpers and their tests, and
  the Flash e2e. The toolbar keeps no level control.
- Keep `?variant=flash` parsing and playing, stored Flash solves, the `flash`
  star and the `flashStart` front matter (Deno reads it): old links work until
  item 10 redirects them, and history is never deleted.
- `getFlashLevel` lost its only caller with `getOfferedFlashLevel`, so it is
  deleted; item 8 (the KV import) brings it back if it needs it.

## Non-goals

Redirecting old Flash links (10), Flash tabs on solutions (15), and any change
to the Deno app.
