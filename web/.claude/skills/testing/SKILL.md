---
name: testing
description: Testing philosophy for web/ — what to test, realistic scenarios, what not to bother with
---

# Testing approach

Most rules here are Oxlint rules (`plugins/skub.ts`) and fail `bun run lint`.
A new rule grandfathers today's violations per file, in a list that only
shrinks (`docs/cloudflare-move/harness.md#grandfathering`).

## What to test

The game logic is the soul of the app, and is relatively easy to reason about
and test. It should be 100% covered, and using realistic scenarios that can end
up catching refactor bugs. vs dummy code that only tests one specific util case.
Every `src/game/` module has a sibling test, and the coverage gate checks each
file, apart from those grandfathered in `web/bunfig.toml`.

## What to skip

Client side hooks etc. are not a priority to test, as they are supportive. 3rd
party wrappers are not a priority, as they end up testing very little in
practice. No component tests, ever. No negative assertions ("X never happens"):
one mistake and they pass for the wrong reasons. Those go in the docs as review
rules.

## Assertion style

Arrange, act, assert. Single deep equality, one scenario per test, and the
assert comes last. The act always lands in `const result = …`, and the assert
compares `result`; never call the subject inside the assert.

## Unit test shape

- Zero fixtures, zero helpers. The file holds imports and `test()` calls only;
  each test arranges inline, boards as literals.
- Import the test libs and the module under test, nothing else. Types are free.
- Arrange only what the function exercises. Functions take narrow generic
  contracts (`<T extends Pick<Board, "walls">>`), so a test needs no casts —
  type assertions are banned in tests.
- No mocks. An exception carries its reason in the disable comment.

## Test file conventions

`*_test.ts` naming, co-location with the module under test, `test` from
`bun:test` and asserts from `@std/assert`.

## E2E testing

### Philosophy

Two kinds of test:

- **Page tests** stay within one page: at most one `goto`, expects only at the
  end. They live in `src/pages/**/_e2e/`, beside their page objects. A test
  proves one outcome: one `expect`, plus at most one `toHaveURL`
  (`skub/e2e-single-expect`).
- **Journeys** (`e2e/*-journey_test.ts`) span pages and may assert along the
  way. Only write one when the value is in the chain; don't repeat what page
  tests cover.

Neither kind asserts absence (`.not.`, `toBeHidden()`, `toHaveCount(0)`;
`skub/e2e-no-negative-matchers`). When the outcome really is something
disappearing, disable the rule on that line with a reason.

Prefer **golden path** tests over smoke tests. A smoke test just checks that a
page loads — useful as a baseline, but not the goal. A change runs only the
tests in its blast radius (`bun run select-e2e`).

### JS on and off

Every test runs in two projects: `mobile` (WebKit, JS on) and `desktop-nojs`
(Chromium, JS off). Tag the exceptions `@js-only`, `@desktop-only`,
`@mobile-only` or `@nojs-only`. JS changes presentation, not outcome.
`@offline` tests run only in `mobile-offline` (Chromium): Playwright's WebKit
can't load pages under `setOffline`.

### Selectors

Find elements by role and accessible name, `getByRole` and `getByLabel` only.
No CSS selectors, test IDs, class names or text matchers. If an element has no
name (icon buttons, etc.), add an `aria-label` to the component.

### No mocking

Never mock API calls, services, or the database: no `page.route`, no fake
clock. Tests run against a fresh preview per push, which starts with empty
storage; there is no reset. Offline emulation (`setOffline`) is the browser's
own switch and is fine.

### Shared state

Tests in a run share the database, so never assert on **absolute** aggregate
values — use **delta assertions**: snapshot before the action, assert it
changed by exactly the expected amount. User-owned data is isolated per test
via cookie-based teardown.

### Page objects

Page objects are thin query wrappers only. No assertions inside them. Scope a
locator that could match twice to the nearest unique parent. Methods must not
encapsulate game-solving logic — moves come from the caller.

### Accessibility as a test constraint

When a test can't find an element because it has no name, the fix belongs in
the **app** (add `aria-label`), not in the test. The suite is a forcing
function for accessibility.

### Starting and end state

**Starting state**: only what another page could realistically produce — a
link, a cookie, a store write via the seeding endpoints. That includes an
independent sub-state param (`?hint=1`); a sub-state coupled to game state (the
celebration) starts from a solved-board URL plus a seeded player.

**End state**: a UI assertion, optionally plus a URL / cookie assertion the
next page will pick up.
