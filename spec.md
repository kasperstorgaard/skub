# Waiting solves stay with the player who made them

Split from PR 8 of the offline stack
([plan](specs/526-feat-offline-plan.md), design.md "Writes", decision 77).

## Problem

A solve kept on the device goes out as whoever is playing when it is sent. Log
out first, and it lands on the new player and names them for good.

## Approach

On the profile page, "Log in" and "Log out" first send what is waiting, for up
to about 5 seconds, then carry on as before. With nothing waiting, nothing
changes.

If some can't be sent:

- **Login goes ahead.** The solves count for the account.
- **Logout stops**, says how many solves aren't sent yet, and lets the player
  log out anyway, which deletes them, or stay logged in.

Logging out anyway deletes the solves only once the logout has gone through, and
nothing is sent in between. Without a connection there is no logging out, so the
dialog says that and the solves stay.

## Non-goals

- Browsers without JS or a service worker: nothing waits there.
