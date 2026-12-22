# A player builds a board

First slice of the editor port (rollout step 4.6): the parity rows **Build a board** and **Autosave**.

## Problem

The new app has no editor. Players who build boards on the Deno app can't resume a draft, start over or have their edits kept.

## Approach

- `GET /puzzles/build` renders the editor from the player's draft, or a blank board. The draft lives in the PlayerDO profile's `draft` column, stored as the puzzle's markdown (what `formatPuzzle` writes), parsed leniently because a draft is saved mid-build.
- `GET /puzzles/new` 303s to the editor. `GET /puzzles/build/reset` clears the draft and 303s to the editor.
- Autosave replaces Deno's `POST /api/store`: the editor posts the markdown to `POST /puzzles/build` through `submitForm()`, which 303s back to the editor. Like Deno it saves 600ms after a change and skips a save whose markdown equals what is already stored (the first-edit fix from #443).
- The editor looks and behaves as on Deno: editable name, click or tap a cell to select it, wall / blocker / puck / hole / portal / destination tools, rotate, mirror, clear, the W C P D keys. Selection lives in the URL (`?active=`) as on the puzzle page.
- One island root (`EditorRoot`) holds the name, board, toolbar, autosave and keys, so they share the puzzle signal. The board edits are pure functions in `game/editor.ts`, unit tested.
- `components/board.tsx` gains an `editing` mode: spaces are links that select them, no move guides, the selected cell is tinted.

## Non-goals (later slices)

- The solver Web Worker, the difficulty badge and the solution overlay (and its Shift key): left out, the badge row is absent.
- Play the draft (the Play button is absent), remix, submit (the Send nudge is absent), the dev-only Review panel.
- Download and `/api/export` are cut. No-JS is not a goal: the editor needs JS.
