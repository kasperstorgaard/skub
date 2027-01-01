# Launch banner

## Problem

When the new app goes live, returning players meet changes nobody told them
about, and have nowhere to report what the feedback dialog can't carry.

## Approach

Home shows returning players (those with the Deno app's `user_id` cookie) a
short signed letter from me about what changed, with my email address. It looks
like the cookie banner, scrolls inside on a short screen, and waits until that
one is answered. Closing it is a form post that sets a cookie for 7 days, so it
works without JS.

The letter ends on its own: it shows through 7 January 2027 (UTC) and never
after.

## Non-goals

- Showing it to new players, or on pages other than Home.
- A general announcement system.
