# Logout revokes the session cookie

## Problem

The middleware trusted any validly signed `session` cookie without looking for
its record, so deleting the record at logout did nothing: a copied cookie kept
working for its one-year lifetime.

## Approach

- A logged-in session cookie carries a signed `login` flag and `checkedAt`.
  Only those are checked against the PlayerDO, once `checkedAt` is 30 minutes
  old, and a live record re-issues the cookie. Both live in the session cookie
  itself, because a holder of a copied cookie can drop any other one.
- A copied cookie may keep working for up to 30 minutes after logout.
- Anonymous sessions have no record and still need no store read.
- A legacy `auth_session` becomes a `login` session with the same id, and a
  vouching `profile` no longer skips the record check.
- A failed record read keeps the login: a store blip logs nobody out, and pages
  due a resync still render.

## Non-goals

- Login cookies issued by the new app before this change carry no flag and stay
  unrevocable.
- The legacy `user_id` cookie still identifies its player (decision 61).
