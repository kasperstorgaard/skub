# Pageviews come from the server

PostHog should be mainly server-side; the browser key is for replays and the like. Today the browser counts pageviews and pageleaves, so a visitor who declined (or hasn't answered) is never counted, and every pageview depends on JS loading after `load`.

## Approach

- The middleware sends a `$pageview` through `server/analytics.ts` for each real page render: a GET navigation answered 200 with HTML. Same identity rule as `track`: the tracking id when accepted, otherwise a fresh random id with no person profile.
- Properties come from the request alone (URL, host, path, `Referer`, `utm_*`, user agent), built by a pure function. A second pure function decides what counts.
- Not counted: pages loaded ahead (`x-ahead`), the service worker's stored copies, other fetches and prefetches, `/switch-check`, authoring pages, redirects and error pages.
- The browser client stops sending pageviews and pageleaves (`capture_pageview: false`, `capture_pageleave: false`). The rest of its setup stays.
- Docs and the cookie policy say so.

## Non-goals

- `$session_id` (replays and sessions linking), cookieless handling of declined visitors, and the rest of the browser init: later PRs.
- No bot list; PostHog classifies bots at query time from `$raw_user_agent`.
