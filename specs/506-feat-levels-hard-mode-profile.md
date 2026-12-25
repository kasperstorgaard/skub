# A player turns hard mode off on their profile

Item 14 of the levels stack (`docs/cloudflare-move/levels.md`). Hard mode can be
turned on from the level picker, but not off again: with it on, the picker never
shows. The profile page gets the switch.

## Approach

- A "Hard mode" switch on `/profile`, with one line: puzzles open on their
  hardest level.
- Like the theme buttons, it is a submit button in a `POST /profile` form that
  303s back. It posts the other state (`hard_mode=on` or `off`), so it works
  without JS, needs no Save button and is safe to replay.
- It writes the same profile cookie field and PlayerDO field as the picker.
- The ported `.gui-switch` styles, so far unused, now dress a `role="switch"`
  button instead of a checkbox.

## Non-goals

- Any other place to change hard mode, or a lower permanent level.
- Grading or gamified wording.
