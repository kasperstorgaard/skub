# Every page has the same frame

## Problem
Each page composed its own `Panel`, so the puzzle, tutorial, preview and builder pages had no panel or footer, and the next error pages would have to remember it too. The Deno app had a panel on all of them.

## Approach
- `layouts/layout.astro` renders the `Panel` after the page's content, so no page can forget it. Pages drop their `<Panel />`.
- The panel is global links only: the Ricochet Robots credit, GitHub, LinkedIn and "Create a puzzle" (`/puzzles/build`).
- `<Layout feedback>` adds "Send feedback" in addition to those links (highscore, profile, as today).
- Home keeps its stats through a `slot="panel"` on the layout: content, not an action.
- The replay page's "High score" button is gone (a page action; the header has the trophy).
- parity.md: "minus the builder link (step 6)" notes now describe the global links.
- Error pages (#457) adopt it by using `Layout`.

## Non-goals
Board sizing and structure, the header (still composed in `Main` per page), page CTAs.
