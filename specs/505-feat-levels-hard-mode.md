# A player can stay on hard

Item 13 of the levels stack (`docs/cloudflare-move/levels.md`). A player who
always wants the hardest board shouldn't have to pick it every time. Hard mode
is set from the picker (and, in item 14, on the profile page).

## Approach

- The picker's form is a POST to the puzzle, which 303s to `?level=<pick>`.
- A "Hard mode" checkbox shows only while Hard is checked (CSS, so it works
  without JS). A lower pick ignores it.
- Only a checked box with Hard picked writes: `hardMode: true` in the signed
  profile cookie and the PlayerDO profile, through the same write path as
  `POST /profile`. Any other pick writes nothing. Nobody starts in hard mode.
- With hard mode on, a bare puzzle URL 303s to `?level=` of the puzzle's top
  level (hard where it has one), so it never renders a board. The tutorial and
  onboarding puzzles play as authored.

## Non-goals

- Turning hard mode off: that's the profile switch (item 14).
- Offline. The service worker doesn't exist yet; the pick is now a POST, so
  item 11's "works offline as a plain GET" no longer holds and the worker has
  to handle it.
- A toolbar control.
