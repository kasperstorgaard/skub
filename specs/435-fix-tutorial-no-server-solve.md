# The tutorial page runs no solver

Follow-ups from the review of the tutorial PRs.

## Intent

The page serves "Show me" from the tutorial's known solution, a constant checked
by a unit test against the board, instead of searching for one on every GET
(design.md: the server runs no search).

## Also

- The replay dialog is inert until it fades in, so it takes no focus unseen.
- The tutorial's "post this solve" switch is explained where it is set.
- Home's card and the nudge use `TUTORIAL_PATH`.
- The replay journey starts at solving, adding only the replay.
- parity.md no longer says the tutorial auto-posts JSON.
