# E2E for feedback and cookie consent

Feedback, the cookie banner and the cookie policy have no e2e today. Pin their
core outcomes on the Deno app before they are ported to `web/`:

- A player who solved a puzzle rates it from the solutions page's "Rate it" nudge and sees the thanks (JS and no-JS).
- A new visitor declines tracking from the banner and it stays away (JS and no-JS).
- The banner links to the cookie policy.

Tests only; no app code changes.
