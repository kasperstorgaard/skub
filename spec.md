# Login and logout have e2e

Login and logout are about to move to the new app and have no e2e today. This writes the parity check first, against the Deno app, as decision 24 asks.

Auth0 can't be driven in CI, so a logged-in player is seeded: an e2e-only endpoint writes the `auth_session` a finished login would leave, and the test sets that cookie. Three journeys, core outcome only:

- a logged-in player sees their email on their profile
- a logged-in player who logs out lands logged out, with the log-in link back
- a visitor who chooses to log in leaves the app for Auth0

Non-goals: the Auth0 callback itself (no test tenant) and open-redirect behaviour (covered by the `return-to` unit test).
