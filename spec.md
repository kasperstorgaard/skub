# Bind the login handshake to the browser

## Problem

The new app stored the login handshake server-side, keyed only by `state`, and
`/auth/login` set no cookie. `/auth/callback` therefore finished a login in any
browser that presented a known `state`. An attacker could start a login, pass
the OTP for their own email, and send the unused callback URL to a victim. The
victim's browser would then link the attacker's Auth0 `sub` to the victim's
player id, and the attacker could log in to the victim's account.

## Approach

As design.md and decision 60 prescribe: `state`, the PKCE verifier and the
return path live in a short-lived signed httpOnly cookie set at `/auth/login`.
The callback requires the cookie's `state` to equal the query's before doing
anything else, and clears the cookie afterwards. The `oauth_state` table is
dropped.

- Expiry is signed into the payload, not left to the browser's Max-Age.
- One-time use comes from Auth0's single-use authorization code and from
  clearing the cookie.
- A mismatch leaves the cookie alone, so a forged link can't end a login that is
  under way.

## Non-goals

The Deno app.
