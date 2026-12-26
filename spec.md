# Offline Home is a row of boards

A follow-up to offline Home ([plan](specs/526-feat-offline-plan.md), design.md
"Offline Home"), from Kasper's notes on the preview. On top of #540, which puts
the puzzles on the device.

## Problem

Offline Home shows two cards, one of them often dimmed, over a bulleted list of
names. The list says nothing about the puzzles, and it is all an offline player
has to choose from.

## Approach

- **A mix of Home and the archive.** Home's title, header and stats stay. The
  archive's row of boards takes the place of the cards and the list: smaller,
  without the dates, today's puzzle first, then the day's unsolved ones, then
  the others on the device.
- **Everything in the row opens.** A puzzle that isn't on the device isn't
  shown, and one solved offline leaves the row.
- **The offline line reads better:** its icon matches the ones on the right, a
  step further from the text, which wraps without a lone last word.

## Non-goals

- Scrolling through every puzzle on the device: the row holds 30.
