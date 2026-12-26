# The tutorial is remembered, and skill is gone

Levels stack item 19 (`docs/cloudflare-move/levels.md`), on top of item 18.

## Problem

The player picks a level before playing, so nothing needs to guess how good they
are. The auto-detected skill level only survives as a stand-in for "has finished
the tutorial", and the authored `difficulty` label no longer decides anything a
player sees.

## Approach

- A stored `tutorialDone`, kept like `hardMode`: in the signed profile cookie
  and the PlayerDO profile (a migration), missing meaning false. The tutorial's
  POST sets it, on a solve and on "I'm ready". The e2e seed endpoint takes it.
- The tutorial is done when `tutorialDone` is stored or the progress cookie
  holds a solve, at any level. One pure function says so for Play next, the home
  tutorial card and the tutorial nudge. Regular solves don't write the flag.
- Skill goes: the assessment, and the field on the player, the profile cookie
  and the PlayerDO. The old column stays unread until cleanup.
- `web/` stops reading the `difficulty` label. It is still written into puzzle
  files (promote, the editor's draft), since Deno reads it there.
- The KV import doesn't exist yet: levels.md item 8 records that a player with a
  skill level gets `tutorialDone`.

## What changes for players

A first solve at any level ends the tutorial offer, where only an authored-level
solve did. This matches Deno, which assesses any solve.

## Non-goals

- Changing the Deno app or the puzzle files.
- The player's own difficulty rating in feedback, which is something else.
