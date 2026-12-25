# The tutorial is remembered, and skill is gone

Levels stack item 19 (`docs/cloudflare-move/levels.md`), on top of item 18.

## Problem

The player picks a level before playing, so nothing needs to guess how good
they are. The auto-detected skill level only survives as a stand-in for "has
finished the tutorial", and the authored `difficulty` label no longer decides
anything a player sees.

## Approach

- A stored `tutorialDone`, kept like `hardMode`: in the signed profile cookie
  and the PlayerDO profile (a migration), missing meaning false. The tutorial's
  POST sets it, on a solve and on "I'm ready". Play next, the home tutorial card
  and the tutorial nudge read it. The e2e seed endpoint takes it.
- Skill goes: the assessment, and the field on the player, the profile cookie
  and the PlayerDO. The old column stays unread until cleanup.
- `web/` stops reading the `difficulty` label. It is still written into puzzle
  files (promote, the editor's draft), since Deno reads it there.
- The KV import doesn't exist yet: levels.md item 8 records that a player with a
  skill level gets `tutorialDone`.

## What changes for players

Only the tutorial marks itself done. A player who skips it and solves puzzles
keeps being offered it (home card, nudge, Play next), where a first solve used
to count.

## Non-goals

- Changing the Deno app or the puzzle files.
- The player's own difficulty rating in feedback, which is something else.
