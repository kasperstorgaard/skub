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
  day: weekday letter over the day number, seven in view, snapping per day,
  then a few days that aren't out yet, muted and not links. The centred day
  has a ring in the link colour and `aria-current="date"`; today's number is
  in the brand colour. A small quiet dot marks a day that is out and not
  played yet, like an uncleared notification; solved and future days have
  none. Tapping a day centres its card, and flicking the strip to rest
  centres the card of its middle day. The row drives the strip smoothly as it
  scrolls.
- **No JS:** each day is a link to `?date=…#…`, the same as the month links,
  so the strip works as plain navigation.

## Non-goals

- Desktop: keeps its calendar. Only the title change reaches it.
- No streaks, counts or other scoring on the strip; the dot is a fact.
- No change to the cards or the row's scrolling.

## As built

The strip is a server-rendered component (`DayStrip`) with every archive day
as a link in its own scroller, three muted not-out-yet days after the last
(and any beyond today), and three spacer columns before the first, so the
ends can centre. Seven are in view, snapping per day. Off-screen days use
`content-visibility: auto` at a fixed size instead of being swapped in and
out, so nothing in the scroller changes layout during momentum. Without JS
each out day is a `?date=…#…` link.

The island hands the strip to `client/archive-strip.ts`. The row drives the
strip: every frame the row moves, `archive-scroller` reports its fractional
centre slot and the strip's `scrollLeft` is set to match, with snapping off
(`data-driven`, lifted 120 ms after the row rests), so there is no smooth
scroll to restart and nothing to fight. A hand flick of the strip is told
apart by the touch or wheel that starts it; once it rests (`scrollend`, or a
150 ms timer without it) the row goes to its middle day. Row-driven writes
never take that path, so the two never echo. Taps are event delegation
(`goTo`). The ring is `aria-current`, today is `data-today`, the dot is
`data-unplayed`, all styled from the `nav`.

On mobile only, the title is one size up (`text-8`, `lg:text-7` on desktop)
and the row's top margin is one step smaller (`max-lg:mt-fl-4`).

## Risk score

Scope 4 (rule 13): width 0 (one page, `/puzzles`), depth 1 (moderate UI: one
component and one island's wiring touched, no server or store code), so
2^(1 + 0 + 1) = 4, within the budget of 8.
