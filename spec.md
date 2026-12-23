# A failing e2e test leaves its trace

A flaky e2e test (`tutorial-journey` in desktop-nojs) failed in CI with no DOM or screenshot to diagnose it.

Playwright now keeps a trace and screenshot for every failed attempt (`retain-on-failure` is per attempt, so a flaky test's failed first attempt survives its passing retry). The e2e job uploads `web/test-results/` as an artifact for 7 days whenever it has content.

Non-goals: HTML report upload, changing retries.
