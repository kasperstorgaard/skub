# Store redesign: entity Durable Objects

[Decision 60](docs/cloudflare-move/decisions.md#60-store-entity-durable-objects-with-the-puzzle-as-the-record),
[design: Store](docs/cloudflare-move/design.md#store). Stacked on the rules PR.

## Problem

The plan put everything in one Durable Object. One location serves every player,
and one object takes all the traffic. The entity-DO spike measured the
alternatives, and an independent review settled on a design.

## Approach

- Record the decision (60), superseding the single-DO entries 2 and 15.
- Rewrite the north star's Store and Write model: the puzzle is the record and
  the single commit point; player, high score, registry and auth objects are idempotent,
  monotonic projections fed by an outbox; sessions live in the PlayerDO and
  `oauth_state` in a signed cookie. Name the cost: login merge.
- Add the spike write-up and align rollout, harness, mission, previews and
  observability notes with it.

## Non-goals

- No code, and no rules change: rules 4 and 12 already hold.
- Placement from other continents stays open.
