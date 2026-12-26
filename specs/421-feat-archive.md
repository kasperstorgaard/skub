# A player browses the archive

`/puzzles` 404s on `web/`: the Home page and the puzzle page's back links have
no archive to go to. This ports the Archive flow (rollout step 4, flow 4) as it
is on Deno (decision 58): the look and behaviour of today's JS-enabled page are
the reference.

## Approach

- **Desktop:** a month calendar with a link per day that has a puzzle (solved
  state and stars from the progress cookie), month links above it, and the
  selected day's card beside it. Server-rendered; everything is a plain link, so
  it works without JS.
- **Mobile:** a full-bleed row of day cards with mandatory snap. Every day is in
  the row from the first paint so its scroll width never changes; the server
  draws only the selected week's thumbnails and the script fills in the others
  as they near view, into boxes of fixed size, never mid-fling. The heading's
  date follows the centred card. Without JS the month links navigate.
- **One island,** the heading, which also drives the row by id (rule: one island
  root per page). The scroller is a `client/` module that takes a draw
  callback, so it stays free of components.
- **Pure pieces** (month list, day hrefs, month names) live in `game/` with
  unit tests.
- **E2E:** Deno's `archives_test.ts` is copied to the page's `_e2e/`, tagged for
  the two projects, plus a mobile test for the card row.

## Non-goals

- The Home page, the Panel and offline dimming of uncached archive links.
- Porting the archive step of `returning-user-flow_test.ts`: web has no journeys
  yet; it returns with them.
- Client-side navigation between months or days.

## Notes

- The `js:` Tailwind variant needs `data-js` on the root, which `web/` doesn't
  set anywhere yet; the page sets it with an inline script, as Deno's layout
  does for every page.
