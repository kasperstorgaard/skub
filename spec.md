# Bound unauthenticated email and storage work

## Problem

`next.skub.app` has no WAF or rate limiting yet. Anyone can post to the feedback
and puzzle submission endpoints, and each new id stores a row and sends an
email. Some client-supplied fields had no size limit.

## Approach

Cap each unbounded field where the request is parsed: the submitted board file,
the client-made id and the page a feedback came from. Messages and reply
addresses were already capped. Nothing changes for a real client.

## Non-goals

- Limiting how often someone can post. That takes rate limiting at the network
  layer.
- Gating the no-JS hint solve on the `hint_used` cookie. The client controls the
  cookie, so it stops no one, and the design has the hint post never refuse. The
  solve is already bounded per request.
