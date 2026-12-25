# A board URL always names its level

Levels stack, ahead of item 10
([levels.md](docs/cloudflare-move/levels.md#the-level-is-in-the-url)).

## Problem

`?level=` is meant to be explicit on every board URL, but the app writes URLs
without it: an authored-level board's solve, hint and error landings drop it,
and a board played from the bare URL (one level, or onboarding) never has it.
Item 10 reads a URL with moves and no level as an old link, so each of those
would cost a redirect.

## Approach

The puzzle page builds its board's links and forms from a URL that names the
level being played, the authored one included. Play state keeps that level, so
POSTs carry it to their landings. The authored level still has no start, so
scoring, the progress cookie and the skill assessment are unchanged.

## Non-goals

- The bare URL itself: it still shows the picker, or the board, with no
  redirect.
- The tutorial, preview and solution replays, whose URLs name no level.
- Old-link redirects (item 10).
