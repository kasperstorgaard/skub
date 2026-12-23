# Previews are built by Cloudflare

Records the owner's decision (2026-12-23, decision 69) that `web/`'s deploy
config lives in Cloudflare and PR previews are built by Workers Builds.

- Plain vars are Workers Builds build variables; secrets are Worker secrets
  (production) and Previews Base config secrets (previews). GitHub keeps only
  the cleanup token, account ID and `E2E_SECRET`.
- Workers Builds deploys the per-push and branch previews; CI waits for its
  check run, runs e2e, and still deletes previews.
- North star docs amended to match; decision 52 marked superseded in part.

Non-goals: no code or workflow changes; a later PR changes the workflow.
