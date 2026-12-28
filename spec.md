# The old app's players move to the new one

Every player keeps their solves, stars, name, streak and login when `skub.app`
switches. Until then the same import fills the new app with real data to test on.

## Approach

The old app already writes everything about its players to one file every hour. A
script reads such a file and sends it to the new app, which stores it.

- **Run by hand,** with one command, as often as wanted, and once more at the
  switch. The plan had an hourly job instead. That needs a Google key in
  Cloudflare and code that is thrown away after the switch, only to keep the test
  site at most an hour behind. While testing, run it about once a day. For
  Kasper to agree to, as the hourly job was his decision (18).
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
| Sessions | Only in the last import, so nobody has to log in again. Before that they are no use, as the browser doesn't send them to the test address |
| Ratings and feedback | Kept, without emailing any of it again |

- **Left behind:** logins under way, and the million bot records, which the file
  doesn't have.
- **What can't be placed** is listed by the script, not dropped silently: a puzzle
  the new app doesn't know, or an old solution with no player.

## When both apps have something

- **The old app wins** on theme, email and draft, until the switch.
- **Solves made on the new app stay.** If a tester there found a path first and a
  real player had it already, the real player gets the claim. The tester keeps
  the star they saw.
- **The old app's login wins too.** Someone who logged in on the new app before
  the first import has a new, empty player there. The import ties their login to
  their real one.

## Checking it

The script ends with a comparison, and fails if something is off:

- solutions per puzzle, players and logins, against the file;
- every player's solves and stars, against the old app's own totals;
- nothing still waiting to be passed on to players and the high score. What was
  given up on is tried again by the next run.

The new app may score a past solve differently from the old one. Differences are
listed by player, so that each is either explained or a bug.

## Pull requests

1. A rating reaches the player's record. Today it doesn't, so which puzzles you
   have rated is forgotten with the cookie. The import needs the same step.
2. Reading the file: from its lines to solutions, players, logins and feedback.
   Pure functions, unit tested.
3. Storing solutions: the endpoint, the script, and a retry for what was given up
   on.
4. Storing players, logins, ratings and feedback.
5. The comparison. Then a trial with a real file on a preview, without sessions,
   timed and deleted afterwards, as it holds real emails.

## Open

- **Players who never solved or logged in** aren't in the file: they sit among the
  million bot records, which take hours to read. Without them, a visitor loses
  their theme, name, draft or finished tutorial. Decision 61 promised to move
  them. To decide before the switch.

## Non-goals

- Anything going back to the old app.
- Pausing writes on the old app for the last import: a change to that app, before
  the switch.
