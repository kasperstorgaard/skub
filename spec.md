# Launch banner

## Problem

When the new app goes live, returning players meet changes nobody told them
about, and have nowhere to report what the feedback dialog can't carry.

## Approach

Home shows returning players (those with the Deno app's `user_id` cookie) a
card listing what changed, with an email address. It looks like the cookie
banner and waits until that one is answered. Closing it is a form post that
sets a cookie, so it works without JS.

## Non-goals

- Showing it to new players, or on pages other than Home.
- A general announcement system.
