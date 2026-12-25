# A logged-in device catches up within 30 minutes

## Intent

Pages render from the `profile` and `progress` cookies, which web/ rebuilds only
when one is missing or fails verification. A device that stays logged in never
sees the name, theme, hard mode or stars changed on another device. The Deno app
resyncs such a device every 30 minutes; keep that behaviour.

## Approach

- The middleware treats a logged-in player's cookies as due when the profile
  cookie's `syncedAt` is over 30 minutes old or missing. Logged in means the
  profile carries an email, as on the profile page: every visitor has a session
  cookie, so a session says nothing.
- A due device goes through the same rebuild as a missing cookie, both cookies,
  and is stamped with a new `syncedAt`.
- The rebuilt progress is merged into the cookie's rather than replacing it, as
  every progress-cookie write is: a solve whose projection has not reached the
  PlayerDO yet stays.

## Non-goals

- Anonymous players: nothing of theirs is made elsewhere.
- Revoking a session that was ended elsewhere.
- Anything sooner than 30 minutes (push, polling).
- An e2e test: it needs a signed cookie with an old `syncedAt`, which the
  seeding endpoints can't make, and there is no fake clock.
