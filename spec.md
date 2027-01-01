# Harden the PostHog proxy

The `/ph/*` proxy sends requests to a fixed PostHog host, but served whatever
came back from our own origin: any project's loader script, upstream cookies and
redirects, and any HTML a PostHog path might return.

- Serve only the paths posthog-js asks for, and the `array/` files of our own
  project key only. Anything else is a 404.
- Proxied responses can't set cookies, redirect, be sniffed into another type or
  run as a page of ours.

Non-goals: a CSP for the app's own pages.
