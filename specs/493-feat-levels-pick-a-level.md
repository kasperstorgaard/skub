# A player picks a level before playing

Item 11 of the levels stack (`docs/cloudflare-move/levels.md`). Until now a bare
puzzle URL plays the authored board and Flash is the only way down. Now the
player is asked which level to play first. The picker is the only level choice:
no lock cookie, no level switch while playing (decision 71).

## Approach

- A bare puzzle URL (no params) on a puzzle with two or more levels shows a
  small level picker, a page sub-state decided by `getPuzzleState` (decision
  59). Explicit params and error, feedback, hint and Flash states win; a puzzle
  with one level, and onboarding puzzles, skip it.
- The dialog is one segment row of Easy, Medium and Hard, reusing the rating
  dialog's segment styles (lifted to a shared module, look unchanged); a level
  the puzzle lacks is disabled and dimmed. One placeholder line per offered
  level, by its place among them ("The full puzzle.", "A little shorter.", "A
  quick one."), shown with CSS `has-checked`, and Play. The highest level on
  offer is preselected.
- Play is a plain GET form to `/puzzles/[slug]` with `name="level"`, so it lands
  on `?level=` with no JS, no cookie and no offline special case.
- E2E: `PuzzlePage.goto` opens the authored level's `?level=` so existing tests
  land on a board; `gotoBare` is the bare URL. One new test picks a level and
  lands on it.

## Non-goals

A lock, a toolbar level control and `?pick=1`; hard mode (13-14); old-link
redirects (10); removing Flash (12).
