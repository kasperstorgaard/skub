# An author browses candidates

PR 1 of the authoring port (rollout step 4, item 8, decision 19). Later PRs in
the stack: review/rate/tag, review/edit handoff from the editor, promote,
scripts.

## Problem

The authoring tool still lives in `deno/`. Decision 19 moves it into the new app
as dev-only pages. This PR ports the first screen, the `/candidates` list
(`?show=promoted`), and the plumbing every later authoring PR builds on.

## Approach

- `web/integrations/authoring.ts`, an Astro integration. Under `astro dev` only
  it injects the authoring pages, keeps `deno/candidates` and `*.tmp.*` out of
  Vite's watcher, and adds one Vite middleware (`/__authoring/fs`) that does fs
  I/O on the Node side, jailed to `deno/candidates`. Nothing reaches
  `astro build`.
- Pages render in workerd, which has no host fs, so they fetch the bridge. The
  bridge origin is the dev server's own local address (`server.resolvedUrls`),
  handed to workerd through a virtual module, not the request's origin (it may
  be a proxy).
- Injected pages live in `src/authoring/`, a new layer (may import authoring,
  components, layouts, lib, game, server). `check:islands` scans it; the
  blast-radius config classifies it `none` (no preview e2e reaches it). The page
  also 404s unless the app environment is development.
- The list matches the Deno page: families, newest first, promoted hidden unless
  `?show=promoted`, in the new app's card style.

## Non-goals

Detail, review, rating, tags, edit, promote and the save API; the scripts.
