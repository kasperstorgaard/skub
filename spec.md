# E2E for feedback and cookie consent

Feedback, the cookie banner and the cookie policy have no e2e today. Pin their
core outcomes on the Deno app before they are ported to `web/`:

- A player rates a puzzle from the panel's feedback link and sees the thanks (JS and no-JS).
- A new visitor declines tracking from the banner and it stays away (JS and no-JS).
- The banner links to the cookie policy.

Tests only; no app code changes.
