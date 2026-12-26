# Offline, there is always a next puzzle

A follow-up to offline Home ([plan](specs/526-feat-offline-plan.md), design.md
"Offline Home"), from Kasper's notes on the preview. On top of #540, which puts
the puzzles on the device.

## Problem

Offline Home is two cards, the second one often dimmed, over a bulleted list of
names. "Next puzzle" after a solve only knows the day's set, so it runs out long
before the device does.

## Approach

- **Playing next is the one way on.** The list goes. Home keeps its two cards:
  today's puzzle, and the next one on the device. "Next puzzle" after a solve
  picks the same way.
- **It never runs out.** A random unsolved puzzle, and once all are solved a
  random solved one, with its stars.
- **Lars and Lone are for right after the tutorial.** They come first while
  nothing else is solved, and never again after that. Online too: Home's card,
  "Play one more" and the day's set share the rule.
- **A line says what is there:** "124 puzzles on this device, 37 solved."
- **A shuffle button** by the card swaps a random puzzle for another.
- **The offline line reads better:** its icon matches the ones on the right, a
  step further from the text, which wraps without a lone last word.

The device keeps the player's own list, solved and unsolved, beside the puzzle
files. It replaces the count each page carried in #540.

## Non-goals

- Choosing a puzzle from the archive offline.
- Shuffle on Home online: in TODO.md.
