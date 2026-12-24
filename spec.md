# A player picks a level before playing

Item 11a of the levels stack (`docs/cloudflare-move/levels.md`). Until now a
bare puzzle URL plays the authored board and Flash is the only way down. Now the
player is asked which level to play first.

## Approach

- A bare puzzle URL (no params) with no lock shows a small level picker, a page
  sub-state decided by `getPuzzleState` (decision 59). Explicit params and
  error, feedback, hint and Flash states win; a puzzle with one level, and
  onboarding puzzles, skip it.
- The dialog is one segment row of the puzzle's levels, reusing the rating
  dialog's segment styles (lifted to a shared module, look unchanged), one
  placeholder line per level shown with CSS `has-checked` ("The full puzzle.",
  "A little shorter.", "A quick one."), and Play. The highest level is
  preselected.
- Play is a form POST to `/puzzles/[slug]/level`: it sets the `level_lock`
  cookie (path-scoped, 24 h, the lowest level picked) and 303s to `?level=`.
  Works without JS. Offline, a small script navigates to the checked level
  instead of posting. This is scaffolding until web/'s service worker lands.
- A bare URL with a lock 303s to the lock's level (or the authored one, when the
  puzzle lacks it). The cookie only picks where the player is sent.
- E2E: `PuzzlePage.goto` seeds a lock so existing tests land on a board;
  `gotoUnpicked` is the bare URL. One new test picks a level and lands on it.

## Non-goals

The toolbar label, `?pick=1`, disabled levels and the redirect down from a board
above the lock (11b); hard mode (13-14); old-link redirects (10); removing Flash
(12).
