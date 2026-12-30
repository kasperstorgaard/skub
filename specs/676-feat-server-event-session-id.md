# A server event links to the visitor's replay

Server events (pageviews, game events, exceptions) are separate from the replay the browser records, so PostHog can't show which events belong to which recording.

For accepted visitors only, the Worker reads PostHog's own cookie (`ph_<key>_posthog`) from the request and puts its session id on server events as `$session_id`, through the one shared place in `analytics.ts`. Only the session id is taken; identity stays the app's tracking id. A pure function decides which id, if any: none for visitors who haven't accepted, none when the cookie is absent, unreadable or has no session, none when the session is stale (last activity within 30 minutes and start within 24 hours, absolute differences so a fast browser clock can't keep a session alive). The older cookie shape with no start time is judged on activity alone.

## Non-goals

No bootstrap handoff, no server-written cookie, no `withContext`, no `$window_id`.

## Known gaps

- The first pageview after accepting is unlinked: the browser has set no cookie yet.
- Server-only browsing for over 30 minutes without browser activity stops carrying an id: the server can't refresh the activity time.
- The cookie format is semi-public (posthog-node's own helpers parse it). A custom `persistence`, `persistence_name` or `session_idle_timeout_seconds` would break it.
- A request right after `identify()` or `reset()` can carry a stale session.
- Server events with a live id might lengthen session duration slightly (inference, undocumented).
- `$window_id` is not sent (not known to be required).
