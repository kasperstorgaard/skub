# A new player is pointed to the tutorial

Last of three PRs porting the Tutorial flows, on top of "A player watches the
tutorial replay".

## Intent

A player with no skill level yet is offered the tutorial where they land: Home's
second card is "New here? Learn the basics", and a puzzle page carries a tip with
a "Learn the basics" link where the Flash nudge sits for everyone else.

## Approach

- Home swaps its recommended-puzzle card for a tutorial card for a new player.
- The tutorial nudge is server-rendered and slotted into `PuzzleRoot` in the
  Flash nudge's place, so it works without JS and the two never show together.
- Restores the Deno e2e for both; ticks the Tutorial rows in `parity.md`.
