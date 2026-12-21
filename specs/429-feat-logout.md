# A player logs out

Logging out ports `GET /auth/logout` to the new app. The device starts over: the player's session is deleted (their own, and an imported Deno `auth_session` with its index entry), the session, `user_id`, `auth_session`, `profile` and `progress` cookies are cleared, and the player lands on `/profile` as a new anonymous visitor ([decision 61](docs/cloudflare-move/decisions.md#61-legacy-cookies-keep-every-player-at-the-switch)). Deno's logout never visits Auth0, so no Auth0 env is needed.

The logout journey is copied from the Deno e2e (#422). Auth0 can't be driven, so a preview-only e2e endpoint seeds a session the way the import leaves one, and the test holds it in the `auth_session` cookie.

Non-goals: login (its own PRs), the login merge fan-out, the oauth state.
