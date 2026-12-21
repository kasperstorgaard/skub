# Port the sidebar Panel to every ported page

Deno's pages share a sidebar (a bottom panel on mobile): the credits, and per
page a few children. `web/` left it out "until step 7" because two of its links
point at unported flows, and each later port copied the deferral. Decision 31
keeps the Panel, so it lands now.

## Approach

- `Panel` and `PanelCredits` port from Deno: the Ricochet Robots credit, GitHub
  and LinkedIn. The builder link (editor, step 6) and the feedback link
  (step 7) wait for their flows, so there are no dead links.
- The layout owns the page grid that makes room for the sidebar on `lg`
  (Deno's `_app.tsx` body classes); the puzzle page's own copy goes.
- Home moves its stats into the Panel, as Deno does; the replay page's Panel
  carries the High score link. Highscore, profile and solutions get the bare
  Panel.

## Non-goals

- The builder and feedback links, `FeedbackDialog` (steps 6 and 7).
- The archive (`/puzzles`) page: it isn't in this stack yet (#421 is on main
  only); it gets its Panel when the stack is rebased.
