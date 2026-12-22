# A player remixes a puzzle

Rollout step 4.6, parity row **Remix a puzzle**.

## Problem

`POST /puzzles/[slug]/clone` does not exist on the new app, so a puzzle's board cannot be copied into the editor.

## Approach

- `POST /puzzles/[slug]/clone` writes the puzzle's markdown to the PlayerDO profile `draft` (name "Untitled", created now, `minMoves` 0, as on Deno) and 303s to `/puzzles/build`. Unreleased puzzles 404 outside dev, like the other `[slug]` routes.
- The copy is a pure `remixDraft` in `game/draft.ts`, unit tested.
- The two Deno e2e cases (lands in the editor, keeps the board) are copied unchanged.

## Non-goals

- The puzzle page's Edit button (dev, unreleased puzzles only) and "clone keeps the name in dev": they go with authoring.
