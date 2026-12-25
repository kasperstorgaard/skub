# A logged-in device catches up within 30 minutes

## Intent

Pages render from the `profile` and `progress` cookies, which web/ rebuilds only
when one is missing or fails verification. A device that stays logged in never
sees the name, theme or hard mode changed on another device. The Deno app
resyncs such a device every 30 minutes; keep that for the profile.

## Approach

- The middleware treats a logged-in player's profile cookie as due when its
  `syncedAt` is over 30 minutes old or missing.
- Logged in means the profile has an email: every visitor in web/ has a session
  cookie, so a session says nothing.
- A due profile goes through the same rebuild as a missing one and is stamped
  with a new `syncedAt`.
- A resync that fails doesn't fail the page: valid cookies render as they are,
  and the next request retries.

## Non-goals

- Progress (solves, stars, rated puzzles). The Deno app resyncs it too; here it
  needs a merge so a not-yet-delivered solve isn't dropped. Left in TODO.md.
- Anonymous players: nothing of theirs is made elsewhere.
- Revoking a session that was ended elsewhere.
- An e2e test: it needs a signed cookie with an old `syncedAt`, which the
  seeding endpoints can't make, and there is no fake clock.
