# The editor is covered by e2e

Rollout step 4 ("E2E first for uncovered flows"): the editor has no e2e on the
Deno app, so porting it to `web/` would have nothing to hold the port to. This
pins the core outcome of each Editor row in `docs/cloudflare-move/parity.md`.

## Pinned

- Build a board: opening the editor resumes the stored draft (with and without
  JS), reset gives a blank board, a cell edit is saved by autosave.
- Autosave and download: the export serves the draft as a `.md` attachment.
- Difficulty badge: a solvable draft shows its shortest solution.
- Play the draft: Play opens the preview, with and without JS.
- Remix a puzzle: the clone POST lands in the editor with the puzzle's board.
- Submit a board: the compose dialog opens for a solved board; an unreadable
  board answers "Puzzle not sent".

## Non-goals

- A successful send. It emails `SUBMISSIONS_EMAIL`, a side effect outside the
  branch DB.
- The Edit button: it only shows in dev, so the clone form is posted directly.
- App changes.
