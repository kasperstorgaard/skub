---
name: testing
description: Testing philosophy — what to test, realistic scenarios, what not to bother with
---

# Testing approach

Two apps, one philosophy. `deno/` keeps its conventions until cleanup; `web/`
enforces the same ideas through lint (`web/plugins/skub.ts`), so most rules
below fail `bun run lint` there rather than waiting for review. New rules
grandfather existing violations per file
(`docs/cloudflare-move/harness.md#grandfathering`).

## What to test

The game logic is the soul of the app, and is relatively easy to reason about
and test. It should be 100% covered, and using realistic scenarios that can end
up catching refactor bugs. vs dummy code that only tests one specific util case.
In `web/` every `src/game/` module has a sibling test and 100% line and function
coverage per file.

## What to skip

Client side hooks etc. are not a priority to test, as they are supportive. 3rd
party wrappers are not a priority, as they end up testing very little in
practice. No component tests, ever. No negative assertions ("X never happens"):
one mistake and they pass for the wrong reasons; such invariants go in the docs
as review rules.

## Unit test shape

- AAA, single deep equality, one scenario per test. The assert comes last.
- Zero fixtures, zero helpers: the file holds imports and `test()` calls only;
  each test arranges inline (boards as literals).
- Import only the test libs and the module under test. Types are free.
- Arrange only what the function exercises. Functions take narrow generic
  contracts (`<T extends Pick<Board, "walls">>`) so tests need no casts; `web/`
  bans type assertions in tests.
- Pure functions only. No mocks; an exception carries its reason in the disable
  comment.

## Test file conventions

`*_test.ts` naming, co-location with the module under test. `deno/` uses
`Deno.test()`; `web/` uses `test` from `bun:test` and `@std/assert`.

## E2E testing

### Philosophy

Two kinds of test:

- **Page tests** stay within the boundary of one page: at most one `goto`, and
  expects only at the end. They live beside the route (`_e2e/` folders).
- **Journeys** (`deno/e2e/*-flow_test.ts`, `web/e2e/*-journey_test.ts`) span
  pages and may assert along the way. Only write one when the value is in the
  chain; don't repeat what page tests already cover.

Prefer **golden path** tests over smoke tests. A smoke test just checks that a
page loads — useful as a baseline, but not the goal. A change runs only the
tests in its blast radius (`e2e/blast-radius.config.ts` in each app).

### Selectors

Find elements by role and accessible name (`getByRole`, `getByLabel`), not CSS
selectors, test IDs, or class names; `web/` lints this, `deno/` also allows
visible text. If an element has no name (icon buttons, etc.), add an
`aria-label` to the component.

### No mocking

Never mock API calls, services, or the database (no `page.route`, no fake
clock). Tests run against a real server with a real store. Offline emulation
(`setOffline`) is the browser's own switch and is fine.

### JS on and off

`web/` runs every test in two projects: `mobile` (WebKit, JS on) and
`desktop-nojs` (Chromium, JS off). Tag the exceptions `@js-only`,
`@desktop-only`, `@mobile-only` or `@nojs-only`. JS changes presentation, not
outcome.

### Shared state

Each branch has its own database, wiped before its e2e run. Within a run tests
still share it, so never assert on **absolute** aggregate values — use **delta
assertions**: snapshot before the action, assert it changed by exactly the
expected amount. User-owned data is isolated per test via cookie-based teardown.

### Page objects

Page objects are thin query wrappers only. No assertions inside them. Scope
locators that could match twice to the nearest unique parent. Page object
methods must not encapsulate game-solving logic — moves come from the caller.

### Accessibility as a test constraint

When a test can't find an element because it has no name, the fix belongs in the
**app** (add `aria-label`), not in the test. The suite is a forcing function for
accessibility.

### Starting and end state

**Starting state**: only what another page could realistically produce — a link,
a cookie, a store write via the seeding endpoints.

**End state**: a UI assertion, optionally plus a URL / cookie assertion the next
page will pick up.
