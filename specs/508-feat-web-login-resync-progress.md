# A logged-in device's stars catch up

## Intent

The 30-minute resync brings a logged-in device's profile up to date, but not its
`progress` cookie: solves, stars and ratings made on another device never
arrive. The Deno app resyncs both.

## Approach

- On the same due resync, what the PlayerDO holds is merged into the progress
  cookie, in the same round trip as the profile read.
- Merged, not replaced as in Deno: a solve reaches the PlayerDO after the
  response, so replacing could drop one just made. A merge follows the rule
  every progress-cookie write does: a higher level replaces a puzzle's result,
  the same level keeps the fewer moves and the better stars, a lower one changes
  nothing; rated puzzles are a union.

## Non-goals

- Anonymous players.
- Anything sooner than 30 minutes.
- A fake clock: the e2e session endpoint hands out the cookies of a device that
  last synced long ago.
