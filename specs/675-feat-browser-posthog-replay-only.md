# The browser's PostHog is only for replays

PostHog should be mainly server sided. Pageviews, game events and exceptions
already come from the server; the browser script is left for what only a
browser can do.

## Approach

- The script loads only for visitors who accepted tracking. A "no" (and no
  answer yet) loads nothing from PostHog in the browser, so `cookieless_mode`
  and the opt-out branch are gone.
- The init turns on session replay (with console logs), browser exception
  capture and web vitals, and turns off autocapture, rage clicks, heatmaps, dead
  clicks, surveys, conversations and feature-flag evaluation. The remote config
  still loads, since replay needs it to switch on.
- `identify(trackingId)` stays, so replays and browser events belong to the same
  person as the server events; person profiles stay on for accepted visitors.
- Nothing is stripped from browser events, so they still carry `$browser`, `$os`,
  `$device_type` and the screen and viewport sizes, which PostHog copies onto the
  person from every event except `$snapshot` and `$performance_event`.
- The cookie policy changes only where a sentence stopped being true: a "no"
  loads no PostHog, and clicks are no longer listed.

## What PostHog shows

Web analytics' browser, OS and device tiles read `$browser`, `$os` and
`$device_type` from `$pageview`. Pageviews are server events without them, so
those tiles show "(not set)". The properties still land on the person, from the
identify, web vitals and exception events of accepted visitors.

## Non-goals

- No user-agent parser on the server.
- No extra event or `setPersonProperties` to carry browser properties; if the
  person turns out to lack them, a lightweight event per visit is decided later.
