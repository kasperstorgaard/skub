# The solutions pages no longer list or replay Flash solves

Flash goes entirely from `web/` (decision 95), as a sequence of one-goal PRs.
This one takes Flash off the solutions pages.

## Approach

- The solutions list loses "Your Flash solves", its extra store read and the
  Flash-aware default tab; the default is the highest level the viewer solved,
  else the top one.
- The replay page loses the Flash start and the Flash landing URL. A stored
  solve flagged `flash`, and any `?variant=flash` link, redirects to the
  puzzle's solutions page, so an old link never 404s or 500s.
- An old Flash link to the solutions page redirects to the page without the
  variant; it needs no `flashStart`.
- The `flash` columns, the schema and the store read that served the Flash list
  stay for the stores' PR; a flagged row simply is not listed.

## Non-goals

- Promotion still generates `flashStart`, and the puzzle page's old-link
  redirect and the stored-level mapping still read it (next PR).
- The stores keep their `flash` columns and the now-unused Flash list read
  (a later PR).
