# Play next picks without a skill level

Levels stack item 18 (`docs/cloudflare-move/levels.md`), on top of item 17.

## Problem

"Play next" and the home card pick by an auto-detected skill level and an
authored `difficulty` label. The player now chooses difficulty in the level
picker, so the recommendation shouldn't guess it.

## Approach

In order:

1. The tutorial, until it is done.
2. The first unsolved onboarding puzzle.
3. A random unplayed released puzzle of any length, never today's daily; once
   all are played, a random one not yet perfected.
4. `loke` once every released puzzle but the daily is perfected: its best moves
   match the optimum at the puzzle's authored level.

The pick takes `tutorialDone`. A tutorial solve isn't stored anywhere, so for
now it means "has a skill level"; item 19 replaces it with a stored flag.

## Existing players

Onboarding is offered to everyone who hasn't solved it, experienced players
included.

## E2E

No expectation changes: the seeded players are beginners, who were already
offered onboarding in order.

## Non-goals

- Removing skill from the player, PlayerDO and import, or the `difficulty` label
  (item 19).
- Moving the tutorial card and nudge to another signal (item 19).
