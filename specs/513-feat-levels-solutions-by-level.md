# Solutions show per level

Levels stack item 15 (`docs/cloudflare-move/levels.md`), on top of "A replay
starts from its solve's level".

## Problem

Solves are stored per level, but the solutions page still splits them into
Regular and Flash. Every level's solves land in one list, though each is played
from a different start and can't be compared.

## Approach

- Level tabs (`?level=`) on the solutions page, only for the levels the puzzle
  offers, replacing the Flash tab. Server-rendered links, so no JS needed. Each
  tab lists its level's paths, counted from the level's start.
- The bare URL shows the highest level the viewer has solved (decision 70),
  counting Flash solves at the level they map to, else the top level on offer.
- Onboarding puzzles play as authored, so they get no tabs.
- Past Flash solves stay out of the shared paths. The viewer's own are listed
  under "Your Flash solves" on the tab their Flash board maps to, and a replay's
  back link returns there. All of them are listed.
- An old `?variant=flash` solutions link 303s to that same tab.
- The celebration's "See solutions" opens the tab for the level just played.

## Non-goals

- Naming the level on the board, cards or replay.
- A Flash list of other players' solves.
- Per-level high scores (items 16 and 17).
