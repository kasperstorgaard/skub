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

The strip is one component (`WeekStrip`) rendered twice: by the page for the
first paint and no-JS, and by the single `ArchiveHeading` island into
`#archive-week` once hydrated, following the centred-day signal (the island
check allows one island per page). The row and strip share a `self-end` wrapper.
