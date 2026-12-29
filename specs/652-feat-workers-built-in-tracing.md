# The new app's requests are traced in Cloudflare

The docs planned OTLP export to an external backend, a choice never made.
Cloudflare has tracing built in, so the new app uses that: `observability.traces`
on in the Worker config, default sampling, traces read in the Cloudflare
dashboard (seven-day retention). Handler, fetch, binding and Durable Object
calls get spans with no code.

Non-goals: custom spans, `@opentelemetry/api`, any external backend.

Docs follow: design.md, harness.md, rollout.md and decision 93.

Not verified here: traces appearing in the dashboard (Kasper checks after
deploy), and the cost of stored traces against Observability usage (billed
since 2026-12-01) at Skub's volume.
