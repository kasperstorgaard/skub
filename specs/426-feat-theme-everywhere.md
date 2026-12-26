# A player's theme shows on every page

Every page on `web/` renders in the skub theme, whatever the player picked.
Players already carry a theme in their profile cookie (imported from the Deno
app), so the layout can show it before any page lets them change it.

## Approach

- The layout sets `data-theme` and its section from the signed `profile` cookie
  and links that theme's stylesheet only, so a GET still reads no store.
- A stored theme with no stylesheet behind it (a retired retro theme) renders as
  skub.
- Covered by one e2e on Home: a seeded player's theme colours the page.

## Non-goals

- Picking a theme (the Profile PR).
