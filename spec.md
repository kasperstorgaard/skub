# A player watches the tutorial replay

Second of three PRs porting the Tutorial flows, on top of "A new player solves
the tutorial".

## Intent

While solving the tutorial, "Show me" replays a solution on the board. When the
moves have played, a dialog says "That's one way to solve it" and offers "I'm
ready".

## Approach

- `?mode=replay&moves=…` plays the moves out from the start once the board is
  hydrated, on the same island as solving; the replay step wins over the solved
  step the moves would otherwise show.
- The solution comes from the solver, not an env var, so the page needs no
  secret to know it.
- The dialog fades in after one second per move; without JS the board shows the
  end state and the dialog still arrives.

## Non-goals

Replay speed (`replay_speed`) isn't carried over; the nudges come next.
