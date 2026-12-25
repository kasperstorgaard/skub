# The board shows its level

Part of the levels stack (`docs/cloudflare-move/levels.md`). Since decision 71
there is no level control in play, so nothing says which level a board is.

## Approach

- The puzzle page names the level played in the title row, beside the score
  badge: quiet muted text ("Medium"), a status rather than a control, so no
  link.
- The level is `?level=` when the puzzle has that start, else the authored level
  (`getPlayedLevel`). Nothing shows on a `?variant=flash` board, on an
  onboarding puzzle, on the tutorial and preview, or on the bare picker URL.
- One `LevelLabel` component, server-rendered with the island's first paint, so
  it works without JS and the listings' label can reuse it later.
- One e2e: `?level=easy` says "Easy".

## Non-goals

The listings' level label, and any level control while playing.
