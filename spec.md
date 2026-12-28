# The new app's players are backed up every hour

The new app keeps its data in many small databases (Durable Objects): one per
puzzle, one per player and a few shared ones, about 1,600 once today's players
are imported. Cloudflare can take each back
to any minute of the last 30 days. That covers a bug or a bad write. It doesn't
cover losing the databases themselves: a wrong config change, a deleted Worker
or a closed account. The backup is for that, and must be in place, with a
restore tried, before the switch.

It is not what the import reads: that is the Deno app's own hourly backup, which
exists already.

## Approach

Every hour a cron reads the records and writes one file to Google Cloud Storage.

- **Where:** the bucket the Deno app uses (`gs://skub-kv-backups`), under `web/`,
  kept 30 days. Another company than the one that holds the data, so one lost
  account doesn't take both. Cloudflare's own storage (R2) would need no key, but
  goes with the account.
- **Access:** a new Google service account that can add files and nothing else,
  so a leaked key can't read, change or delete a backup. Its key is a secret on
  production only. Tokens are signed with the platform's own crypto, no SDK.
- **What:** records only.

  | Object | Kept | Left out, as it is rebuilt or short-lived |
  | --- | --- | --- |
  | Puzzle | solutions, feedback | |
  | Player | profile, sessions | solves, rated puzzles |
  | Auth | login links, old sessions | logins under way |
  | Registry | players | |
  | Feedback | messages, submitted puzzles | |
  | High score | | all of it |

- **Nothing is missed silently:** every table is listed as kept or left out, and
  a test fails for a new table that is neither.
- **Finding them:** puzzles from the bundled list, players from the registry.
- **The file:** gzipped JSON Lines, one line per row with its object and table,
  named by the hour: `web/2026-12-28T11.jsonl.gz`. The last line has the counts,
  so a file cut short is recognised.
- **Not a snapshot:** objects are read moments apart, as today. A solve landing
  meanwhile is in the next hour's file.
- **When it fails:** an object that can't be read is tried again, then named in
  the last line, and the rest is still saved. Kasper gets an email, at most one a
  day, for that or for a run that saved nothing.
- **Production only:** previews get no cron and no key.
- **Cost:** about 1.2 million small calls a month. A million are included; the
  rest is a few cents.

## Restore

For one broken object, Cloudflare's own recovery to a point in time comes first.
Restoring from the file is for when that isn't there.

- **How:** a script sends the file in parts to an endpoint that writes the rows.
  The endpoint exists only where a restore secret is set: on a preview for a
  drill, and in production only while restoring.
- **Safe to repeat:** rows already there are left alone.
- **The rest is rebuilt:** restored solutions are sent through the outbox again,
  which fills in players' solves and the high score. Feedback is not, or every old
  message would be emailed again.
- **Players keep their ids:** a new player's id only works in the store that made
  it. Anywhere else it is refused (tested in the Workers runtime), and the player
  would be locked out of their own data. So the store then reaches that player by
  using the id as a name. Imported players are reached by name already.
- **The drill:** restore a production backup onto a preview made for it, compare
  the counts of players, solutions and high score, click through the pages, and
  delete the preview. It holds real emails and sessions while it exists.

## Pull requests

1. The backup: the cron, the file and the failure email.
2. The restore: the endpoint, the script, ids from another store, and the drill.

## By hand, by Kasper

- Create the Google service account and its key, and add the key as a secret on
  the production Worker. If Google refuses to make keys for the project, R2 is
  the fallback.
- Add `web/` to the bucket's 30-day rule.

## Non-goals

- Backing up only what changed: a full copy is small, and any one file restores
  on its own.
- A button for Cloudflare's point-in-time recovery. Worth having before the
  switch, but a change of its own.
- The import of the Deno app's data. It can reuse the restore's way of writing
  rows.
