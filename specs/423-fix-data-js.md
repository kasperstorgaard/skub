# Dialogs fade in with JS

Nothing in `web/` set `data-js` on the document, so the `js:` variant and the
`[data-js] dialog` rules never matched and dialogs skipped their entrance
animation.

The shared layout now sets `data-js` from a tiny inline `<head>` script,
mirroring the Deno app, so it is set before first paint. No-JS visitors are
unchanged. Builds on the dialogs-as-modals change: the `[data-js]` rules expect
a modal.

Non-goal: the `/puzzles` stopgap in #421 is left to that PR.
