# Security headers on the new app

## Problem

Responses from `web/` carry no security headers: nothing stops framing, MIME
sniffing, a downgrade to http, or an injected script from running.

## Approach

- The middleware sets the headers, from one pure function.
- Every response it answers gets `nosniff`; static files get it from `_headers`.
- Pages also get `Referrer-Policy`, `X-Frame-Options` and `Permissions-Policy`.
- Previews and production also get HSTS and an enforcing
  `Content-Security-Policy`; development has neither.
- Scripts run from our origin, by per-request nonce, or by hash for the inline
  ones that can't carry it. Page scripts are never inlined.

## Non-goals

- The `/ph/*` proxy, hardened separately. It is our origin, so `script-src 'self'`
  does not contain it.
- `form-action`: login's form redirects to Auth0.
- Styles keep `'unsafe-inline'`: boards set `style` attributes and keyframes.
