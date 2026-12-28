# The old app's players move to the new one

Every player keeps their solves, stars, name, streak and login when `skub.app`
switches. Until then the same import fills the new app, which only Kasper uses,
so they can see their own account there, that everyone else's came along still
logged in, and that the app holds up with far more data than one tester makes.

## Approach

The old app already writes everything about its players to one file every hour. A
script reads such a file and sends it to the new app, which stores it.

- **Run by hand,** with one command, as often as wanted, and once more at the
  switch. The plan had an hourly job instead. That needs a Google key in
  Cloudflare and code that is thrown away after the switch, only to keep the test
  site at most an hour behind. While testing, run it about once a day.
  Kasper's call; it revises decision 18.
- **Safe to run again:** what is there already is skipped, so a later run adds
  only what is new.
- **The way in:** an endpoint that exists only where an import secret is set.
  Whoever holds the secret could log in as anyone, so removing it is a step in the
  switch, right after the last import. The code goes with the old app.
- **Order:** names before solutions, or the high score could keep an older name.

## What moves

| Old app | New app |
| --- | --- |
| Solution (one of its four copies) | The puzzle's record, at the time its id holds. A full solve is stored with the puzzle's own level. A Flash solve has none, and the new app already knows where it counts |
| First to find a path | Kept as the old app decided it, never worked out again |
| Stars and high score | Worked out from the solutions, as for any solve |
| Name, theme, email, puzzle draft | The player |
| Skill level | Only that the tutorial is done |
| Login | Kept: the same login finds the same player |
| Sessions | Kept, in every import, so nobody has to log in again and it is checked long before the switch |
| Ratings and feedback | Kept, without emailing any of it again |

- **Left behind:** logins being made at that moment, and the million bot records, which the file
  doesn't have.
- **What can't be placed** is listed by the script, not dropped silently.

### What the real file holds

Counted in the file of 2026-12-28, 08:00 UTC: 20,102 solutions by 1,301 players,
19 logins, 35 sessions, 147 drafts and 7 ratings.

- **Stars agree.** Scored the new app's way, all 10,891 results of a player on a
  puzzle come out as the old app has them.
- **392 solutions have no player,** only a name: the first month's, until
  2026-03-06. They stay on their puzzles' solution pages, and the 313 paths only
  they found count as found, as now. They give nobody stars, as now.
- **72 more, also without a player, are on nine puzzles that were removed** in
  February 2026. They stay behind, as no page shows them.
- **One player has the same path twice** on a puzzle. The older one is kept.

## When both apps have something

Until the switch the old app's data wins; what is made on the new app is test data.

- **Theme, email and draft** are the old app's.
- **Solves:** if a path was found first on the new app and a real player had it
  already, the real player gets the claim.
- **Login:** Someone who logged in on the new app before
  the first import has a new, empty player there. The import ties their login to
  their real one.

## Checking it

The script ends with a comparison, and fails if something is off:

- solutions per puzzle, players and logins, against the file;
- every player's stars, against the old app's own totals;
- every session: the script visits the new app with it, as the player's browser
  would, and must be logged in as the right player;
- nothing still waiting to be passed on to players and the high score. What was
  given up on is tried again by the next run.

A difference in stars is a bug, as there is none today.

It also times the pages that carry the most: the solutions of the busiest puzzle,
the high score, and the profile of the logged-in player with the most solves. They
are held to the usual page budgets.

## Pull requests

1. A rating reaches the player's record. Today it doesn't, so which puzzles you
   have rated is forgotten with the cookie. The import needs the same step.
2. Reading the file: from its lines to solutions, players, logins and feedback.
   Pure functions, unit tested.
3. Storing solutions: the endpoint, the script, and a retry for what was given up
   on.
4. Storing players, logins, ratings and feedback.
5. The comparison.

Each is tried on a preview with made-up players. A real file goes only to the new
app itself, as it holds emails and sessions.

## Open

- **Emptying the new app before the last import,** so no test solves or stars go
  live and the comparison can expect an exact match. How is to be found out.
- **Players who never solved or logged in** aren't in the file: they sit among the
  million bot records, which take hours to read. Without them, a visitor loses
  their theme, name, draft or finished tutorial. Decision 61 promised to move
  them. To decide before the switch.

## Non-goals

- Anything going back to the old app.
- Pausing writes on the old app for the last import: a change to that app, before
  the switch.
