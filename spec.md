# Archive: week strip, month title

## Problem

On mobile, `/puzzles` is a big date title, an empty gap and the card row. The
gap carries nothing, and the title repeats the day that the centred card
already stands for.

## Approach

- **Title shows the month, not the day.** The year leads in as now, the `h1`
  becomes the month alone ("December"). It follows the centred card as it does
  today, so it changes only when the row crosses a month.
- **Week strip under the row (mobile).** Seven columns, Monday first: weekday
  letter over day number. The centred day has a ring in the link colour and
  `aria-current="date"`. A solved day carries a small quiet dot. Tapping a day
  centres its card. Days outside the archive bounds show but aren't links.
  The strip follows the row: flicking into another week redraws it.
- **No JS:** each day is a link to `?date=…#…`, the same as the month links,
  so the strip works as plain navigation.

## Non-goals

- Desktop: keeps its calendar. Only the title change reaches it.
- No streaks, counts or other scoring on the strip; the dot is a fact.
- No change to the cards or the row's scrolling.

## As built

The strip is a server-rendered component (`WeekStrip`) with every archive day
as a link in its own scroller: seven in view, snapping per day (centre
aligned, like the row), with three spacer columns each end so the first and
last days can centre. The strip's markup is static: the existing
`ArchiveHeading` island (the page's one island) only moves `aria-current`
and scrolls the strip when the centred card changes, and handles taps on
days by event delegation (`goTo`). The ring is styled from `aria-current`.
It is one-way: row to strip, tap to row; scrolling the strip by hand moves
nothing else. Without JS each day is a `?date=…#…` link and the current day
is the strip's `scroll-initial-target`.

The title is one size up (`text-8`) and the row's top margin is one step
smaller (`mt-fl-4`), which is what sets the gap on a phone.
