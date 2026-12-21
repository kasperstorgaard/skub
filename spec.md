# The editor is covered by e2e

Rollout step 4 ("E2E first for uncovered flows"): the editor has no e2e on the
Deno app, so porting it to `web/` would have nothing to hold the port to. This
pins the core outcome of each Editor row in `docs/cloudflare-move/parity.md`.

## Pinned

- Build a board: opening the editor resumes the stored draft, reset gives a
  blank board, an edit is autosaved (seen after a reload).
- Difficulty badge: a solvable draft shows its shortest solution.
- Play the draft: Play opens the preview.
- Remix a puzzle: the clone POST lands in the editor with the puzzle's board.
- Submit a board: the compose dialog opens for a solved board, Send answers
  "Puzzle sent" (needs `SUBMISSIONS_EMAIL` set to Resend's test sink on the
  deploy), and an unreadable board answers "Puzzle not sent".

## Non-goals

- No-JS: not a goal for the editor.
- Download: cut (no UI); `/api/export` is a leftover and is not tested.
- The Edit button: it only shows in dev, so the clone form is posted directly.
- App changes.
