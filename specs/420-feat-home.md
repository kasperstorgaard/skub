# Port Home and the stats (rollout step 4, flow 4)

`GET /` on `web/` is a stub: a heading and a link to today's puzzle. Players
need the real front page: the wordmark, today's daily puzzle, a second card
picked by their skill level, a link to all puzzles, and (once they have solved
something) their streak and stars.

## Approach

- **Flows stay as they are** (decision 58). Same page, same cards, same
  taglines as Deno, server-rendered from the profile and progress cookies, so
  a GET reads no store.
- The recommendation, streak and score maths already live in `game/`; the page
  composes them. The puzzle card and stats summary become components, and the
  thumbnail falls back to the theme's CSS variables as on Deno.
- The Deno `home_test.ts` is copied over as the page's e2e, seeded from the
  store: the daily link, the starter and quick cards, and the streak after
  three dailies.

## Deliberate differences

- A new player gets no "Learn the basics" card: it would link to a tutorial
  page that doesn't exist yet. The "tutorial link for new user" test waits with
  the Tutorial flow, as the tutorial nudge on the puzzle page does.
- The stats sit in the page, not in the sidebar Panel, which comes with step 7.

## Non-goals

- The Archive (`/puzzles`), the tutorial, the profile page.
