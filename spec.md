# The old app's players move to the new one

Every player keeps their solves, stars, name, streak and login when `skub.app`
switches. Until then the same import fills the new app with real data to test on.

## Approach

The old app already writes everything about its players to one file every hour. A
script reads such a file and sends it to the new app, which stores it.

- **Run by hand,** with one command, as often as wanted, and once more at the
  switch. The plan had an hourly job instead. That needs a Google key in
  Cloudflare and code that is thrown away after the switch, only to keep the test
  site at most an hour behind.
- **Safe to run again:** what is there already is skipped, so a later run adds
  only what is new.
- **The way in:** an endpoint that exists only where an import secret is set: on
  production until the switch, and on a preview for a trial. It goes when the old
  app does.

## What moves

| Old app | New app |
| --- | --- |
| Solution (one of its four copies) | The puzzle's record, at the time its id holds. A full solve counts at the puzzle's own level, a Flash solve where its board maps to, as the new app already reads them |
| First to find a path | Kept as the old app decided it, never worked out again |
| Stars and high score | Worked out from the solutions, as for any solve |
| Name, theme, email, puzzle draft | The player |
| Skill level | Only that the tutorial is done |
| Login and sessions | Kept, so nobody has to log in again |
| Ratings and feedback | Kept, without emailing any of it again |

- **Left behind:** logins under way, and the million bot records, which the file
  doesn't have.
- **A puzzle the new app doesn't know** is listed by the script, not dropped
  silently.

## When both apps have something

- **The old app wins** on theme, email and draft, until the switch.
- **Solves made on the new app stay.** If a tester there found a path first and a
  real player had it already, the real player gets the claim. The tester keeps
  the star they saw.
- **Log in on the new app only after the first import.** A login made before it
  is tied to a new, empty player, and the import doesn't change that. The script
  lists such logins.

## Checking it

The script ends with a comparison, and fails if something is off:

- solutions per puzzle, players and logins, against the file;
- every player's solves and stars, against the old app's own totals;
- nothing still waiting to be passed on, and nothing given up on.

The new app may score a past solve differently from the old one. Differences are
listed by player, so that each is either explained or a bug.

## Pull requests

1. A rating reaches the player's record. Today it doesn't, so which puzzles you
   have rated is forgotten with the cookie. The import needs the same step.
2. Reading the file: from its lines to solutions, players, logins and feedback.
   Pure functions, unit tested.
3. Storing it: the endpoint, the script and the comparison. Tried with a real
   file on a preview, which is deleted afterwards, as it holds real emails and
   sessions.

## Open

- **Visitors with only a theme or a finished tutorial** aren't in the file: they
  sit among the million bot records, which take hours to read. Without them, they
  get the default theme and the tutorial card again. To decide before the switch.

## Non-goals

- Anything going back to the old app.
- Pausing writes on the old app for the last import: a change to that app, before
  the switch.
