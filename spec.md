# Earlier puzzles play offline too

PR 6 of the offline stack ([plan](specs/526-feat-offline-plan.md), design.md
"Offline", decision 78). The plan's "up to 50" is superseded: there is no cap.

## Problem

The device keeps the day's set: about ten puzzles. On a long trip a player runs
out, and an older puzzle's link leads to offline Home.

## Approach

- **The other released puzzles are saved slowly,** one every 4 seconds while a
  page is open, unsolved first, then newest. A device has them all after about
  25 minutes of open pages. The day's set still comes first, and nothing is
  saved on Save-Data or a slow connection.
- **A device that has them all asks for nothing.** Each page says how many there
  are, and only a device with fewer asks which.
- **Offline Home lists ten of them,** the day's first. When those are solved
  offline, the next ones take their place. Without this, nothing offline would
  lead to the saved puzzles.

## Non-goals

- "Next puzzle" after an offline solve still picks from the day's set. Past
  that, "More puzzles" leads to the list.
- Browsing or searching the whole archive offline.
