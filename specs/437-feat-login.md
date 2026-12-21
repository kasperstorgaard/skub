# A player logs in

Ports Log in to the new app: `GET /auth/login` sends the visitor through Auth0 (PKCE, one-time state), and `GET /auth/callback` brings them back logged in. Online-only; flows stay as in the Deno app ([decision 58](docs/cloudflare-move/decisions.md)).

## Approach

- `login` keeps `?return_to=` same-origin only, saves a one-time `oauth_state` (verifier, return path, `expires_at`) in the AuthDO, and 303s to Auth0's `/authorize`.
- `callback` consumes the state (missing, used or expired is a 401), exchanges the code, verifies the ID token against Auth0's JWKS, then does what Deno does: the first login claims sub → the device's player (later logins keep the existing mapping), the email goes onto the profile, a new session is stored in the PlayerDO and held in the signed session cookie, and the player is sent back to `return_to`.
- Auth0 domain, client id and secret are Worker secrets, passed to previews like the cookie key; a preview deploy without them fails.
- The e2e copies Deno's "sent to Auth0" test; the logged-in email test already exists (#429). Auth0 itself is never driven.

## Non-goals

- Merging history on login (its own branch); the callback stays as Deno's.
- Allowing `next.skub.app` in Auth0 (step 6), and creating the secrets themselves.
