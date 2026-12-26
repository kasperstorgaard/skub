# A player sees the high score for each level

Levels stack item 17 (`docs/cloudflare-move/levels.md`), on top of item 16.

## Problem

Each level has its own ranking, but `/highscore` shows the hard one unless a
player edits the URL.

## Approach

- A second row of links beside week/all time: Easy, Medium, Hard, each to
  `?level=`, hard when none is asked. Server-rendered, so it works without JS.
- Level links keep the period, and period links keep an asked level, so a switch
  changes one thing.

## Non-goals

- Remembering a level, or picking it from hard mode or the player's solves.
- A level on the profile page's high score link.
