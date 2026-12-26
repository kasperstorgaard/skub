# A deploy doesn't break an open tab

The second PR of the offline stack,
[the plan for rollout step 5](specs/526-feat-offline-plan.md).

## Problem

A deploy removes the previous build's files from the server, and the service
worker drops its copy of them when the new one takes over. A tab opened before
the deploy then fails to load a part it hadn't loaded yet, such as the hint
solver. Saved puzzle pages will need their own build's files too.

## Approach

Each build gets one version, shared by the worker and the server, and every page
carries it in an `x-build` header. The worker already stores each build's files
in their own cache and looks through all of them, so keeping a build means not
deleting its cache.

The worker notes which build each tab runs on when it answers a navigation, and
keeps the notes where they survive it being stopped. When a new worker takes
over, it keeps its own build and those of open tabs, and drops the rest along
with the notes of closed tabs. A tab it has no note for, such as a first visit
that never navigated, keeps everything until it is gone.

Files are only dropped when a later build takes over, not when the tab closes.

An open tab surviving a deploy needs two builds on one address. CI tests each
push at its own address, so this is checked by hand, on the branch preview too
([how](docs/cloudflare-move/harness.md#offline-e2e)).

## Non-goals

- Keeping the builds of saved puzzle pages: nothing saves them yet.
- An automated test of a deploy.
