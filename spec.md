# Archive: day strip, month title

## Problem

On mobile, `/puzzles` is a big date title, an empty gap and the card row. The
gap carries nothing, and the title repeats the day that the centred card
already stands for.

## Approach

- **Title shows the month, not the day.** The year leads in as now, the `h1`
  becomes the month alone ("December"). It follows the centred card as it does
  today, so it changes only when the row crosses a month.
- **Day strip under the row (mobile).** A plain endless list of every archive
  day: weekday letter over the day number, seven in view, snapping per day. The centred day
  has a ring in the link colour and `aria-current="date"`; today's number is
  in the brand colour; a solved day carries a small quiet dot. Tapping a day
  centres its card, and flicking the strip to rest centres the card of its
  middle day. The strip and the row follow each other, without echoing.
- **No JS:** each day is a link to `?date=…#…`, the same as the month links,
  so the strip works as plain navigation.

## Non-goals

- Desktop: keeps its calendar. Only the title change reaches it.
- No streaks, counts or other scoring on the strip; the dot is a fact.
- No change to the cards or the row's scrolling.

## As built

The strip is a server-rendered component (`DayStrip`) with every archive day
as a link in its own scroller: seven in view, snapping per day (centre
aligned, like the row), with three spacer columns each end so the first and
last days can centre. Its markup is static: the page's one island
(`ArchiveHeading`) hands the strip to `client/archive-strip.ts`, which moves
`aria-current` and the strip's scroll when the centred card changes, handles
taps by event delegation (`goTo`), and, when a hand flick of the strip comes to rest (`scrollend`, or a 150 ms timer
without it), centres the middle day's card. The echo stops by comparing the
middle day with the centred day: the row's own moves leave the strip on the
centred day, so they do nothing. The ring is styled from `aria-current`,
today from `data-today`. The island also places the strip on mount, since
`scroll-initial-target` alone proved unreliable. Without JS each day is a
`?date=…#…` link.

On mobile only, the title is one size up (`text-8`, `lg:text-7` on desktop)
and the row's top margin is one step smaller (`max-lg:mt-fl-4`).

## Risk score

Scope 4 (rule 13): width 0 (one page, `/puzzles`), depth 1 (moderate UI: one
component and one island's wiring touched, no server or store code), so
2^(1 + 0 + 1) = 4, within the budget of 8.
