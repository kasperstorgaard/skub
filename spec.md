# Port Profile: name and theme (rollout step 4, flow 5, profile part)

`/profile` on `web/` doesn't exist. A player needs a page to set their name,
pick a theme and see their stats. Every page already renders the player's theme
(the PR below this one).

## Approach

- **Flows stay as they are** (decision 58). `GET /profile` is server-rendered
  from the profile and progress cookies; `POST /profile` saves the name and/or
  theme and 303s back to `/profile`, refreshing the signed `profile` cookie so
  the next GET needs no store read.
- **Names are permanent.** A player without a name can set one (trimmed, 30
  characters); once set it shows read-only. Deno's "Update" is not ported: a
  product change the owner chose over decision 58. `TODO.md` keeps only the
  name-collision part.
- The stats reuse Home's `StatsSummary`; the login and logout links point at
  `/auth/*`, which comes with the next PR.
- Deno's `profile_test.ts` is copied over as the page's e2e. The test endpoints
  `GET` and `DELETE /api/e2e/users/[userId]` come with it.

## Deliberate differences

- No Retro theme group (cut). The tests seed `dracula`, not `dookie`.
- No Panel or FeedbackDialog until step 7.
- No Update button (names are permanent).

## Non-goals

- Login and logout, the offline outbox for the name (step 5), name write-back
  onto earlier solves.
