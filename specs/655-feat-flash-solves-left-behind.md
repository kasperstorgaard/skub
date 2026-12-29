# The import leaves Flash solves behind

Kasper: "Existing flash solves can go, it is an acceptable loss." and "Flash
goes entirely." Decision 95.

## Approach

The Deno backup import skips every solve stored as Flash, and ignores the old
app's stored `flash` score kind. The continuity check reads the same backup the
same way, so both sides expect the same solves and stars. `import-players`
reports how many Flash solves it left out.

## Points consequence

A player who solved puzzle X only in Flash loses that star: 50 points. A player
who solved X both ways is unaffected, as the full solve already replaced the
Flash one.

## Not here

Step 1 of removing Flash from `web/`. Later PRs: the solutions pages' Flash
list and replay; Flash starts at promotion and `flashStart` reads; the stored
`flash` columns. Old Flash links keep redirecting to the solutions page.
