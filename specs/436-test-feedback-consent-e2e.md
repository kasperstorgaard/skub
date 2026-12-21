# A visitor chooses whether to be tracked

## Problem

The new app has the consent cookie helpers but nothing asks the visitor, and
there is no cookie policy to read. Until it does, PostHog (a separate goal)
would have no choice to read.

## Approach

Port the Deno cookie banner and cookie policy as they are. The layout shows the
banner while the `tracking_id` cookie is unset; its Sure and No thanks buttons
post to `/api/consent`, which sets the cookie server-side (a new id, or
"declined") and 303s back to the same-origin referrer. "Change your choice" on
the policy page posts `reset`, which clears it. Works without JS.

Deliberate differences from Deno:

- The banner's slide-in runs only with JS, as the dialogs do, so a no-JS click
  isn't stalled by a moving target.
- The policy page lists the cookies this app sets, and is rendered on demand
  (not prerendered) so the layout can read the consent cookie.

The e2e tests are copied from Deno (#436).

## Non-goals

PostHog loading and the consent event: PostHog reads this cookie when it lands
(the "PostHog proxy" goal).
