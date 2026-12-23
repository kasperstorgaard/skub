# Archive: day strip, month title

## Problem

On mobile, `/puzzles` is a big date title, an empty gap and the card row. The
gap carries nothing, and the title repeats the day that the centred card
already stands for.

## Approach

- **Title shows the month, not the day.** The year leads in as now, the `h1`
  becomes the month alone ("December"). It follows the centred card as it does
  today, so it changes only when the row crosses a month.
- **Day strip above the row (mobile).** Between the title and the cards, full
  bleed and fading out at both edges, a plain endless list of every archive
  day: weekday letter over the day number, seven in view, scrolling freely (only the cards snap),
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
ends can centre. Seven are in view; the strip scrolls freely, only the cards snap. Off-screen days use
`content-visibility: auto` at a fixed size instead of being swapped in and
out, so nothing in the scroller changes layout during momentum. Without JS
each out day is a `?date=…#…` link.

The island hands the strip to `client/archive-strip.ts`. The row drives the
strip: every frame the row moves, `archive-scroller` reports its fractional
centre slot and the strip's `scrollLeft` is set to match,, so there is no smooth scroll
to restart and nothing to fight. A hand flick of the strip is told
apart by the touch or wheel that starts it; once it rests (`scrollend`, or a
150 ms timer without it) the row goes to its middle day. Row-driven writes
never take that path, so the two never echo. Taps are event delegation
(`goTo`). The ring is `aria-current`, today is `data-today`, the dot is
`data-unplayed`, all styled from the `nav`.

The strip is full bleed like the row (`w-dvw`), with a short `mask-image`
fade at both edges. It sits above the row in the same `self-end` wrapper, so
spare height still goes above the pair. The ring centres exactly because the
strip is positioned from the days' measured left and pitch, not from a width
divided by seven: browsers snap column widths to 1/64 px, which drifts by
several px over a few hundred days. The row reports its progress as a slot
where a centred card is a whole number (the gap between cards is allowed for).

On mobile only, the title is one size up (`text-8`, `lg:text-7` on desktop).
The strip sits 28px under the title (the page's row gap) and 35px above the centred card's top edge (`gap-fl-3`, the row's
`mt-fl-1` and its `py-2`). A faint 1px line, the strip's full height, marks the first day of each month. The space under the row is trimmed from 70px to
42px: `Main` takes `max-lg:pb-0 max-lg:-mb-fl-2` through its `className`, which
cancels its own bottom padding and part of the body's 56px row gap. The wrapper is `lg:hidden`, so
desktop is untouched.

## Risk score

Scope 4 (rule 13): width 0 (one page, `/puzzles`), depth 1 (moderate UI: one
component and one island's wiring touched, no server or store code), so
2^(1 + 0 + 1) = 4, within the budget of 8.
