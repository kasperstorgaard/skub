# Offline: the plan for rollout step 5

The stack that makes `web/` work offline, agreed with Kasper (2026-12-26). The
behaviour is decided in
[design.md, Offline](docs/cloudflare-move/design.md#offline) and decisions
32–36, 49, 55, 75 and 77. This spec orders it into PRs.

## Problem

Lose the connection today and the next page is a browser error, and a solve is
only offered for saving again. Players on trains and in tunnels should keep
playing, and never lose a solve.

## Approach

A hand-written service worker keeps Home and a small daily set of puzzles on the
device, and the page queues the solves made without a connection. The server
still renders every page and stays the source of truth. Online, pages still come
from the network, and without JS nothing changes.

The design leaves out some details, needed because a cached page is one document
served for any URL of its puzzle:

- **Pages are cached as a fresh board at an explicit level** (`?level=`), never
  from what the player happened to visit. A bare URL can hold the level picker,
  or redirect to the remembered level once that lands, and a visited one can
  hold a celebration. The level is the authored one until the rolling level
  lands, then the remembered one.
- **The board reads its moves and level from the address bar** when it starts,
  not from the URL it was cached at. A bare link opens at the cached level.
- **Only a fresh board may come from the cache early.** A URL with moves or a
  dialog in it waits for the server up to ~3 s, because the name form and the
  celebration are the server's. Otherwise a slow connection would hide them from
  a player who is online. After that, or if the request fails, it gets the
  cached page too. A slow connection can therefore skip the level picker and
  open the cached level. That is accepted: the rolling level makes the picker a
  first-time thing.
- **Cached pages carry the player's name, theme and stats.** Taking a name,
  changing theme or remembered level, and logging in or out refresh everything
  cached, offline Home included. Offline Home also refreshes with each day's
  set.
- **The page queues and sends solves; the service worker never touches them.**
  An online solve and a waiting one go out the same way as today, so the
  progress cookie doesn't depend on Safari keeping one that a service worker
  received. One tab sends at a time, one solve at a time, so results don't
  overwrite each other. They are sent when a page opens, comes back into view or
  gets its connection back. With no page open they wait for the next visit.
- **Waiting solves stay with the player who made them.** They are sent before a
  login or logout. If they can't be sent, a login goes ahead and they count for
  the account. A logout stops, says why, and lets the player log out anyway
  without them. Otherwise they would land on a new player and name them for
  good.

## Stack (bottom first)

Scores are rule 13 estimates by hand, since there is no diff to score. They
count `web/` as narrow (decision 64). Each PR gets its own spec, brings its
[offline e2e](docs/cloudflare-move/harness.md#offline-e2e) scenarios, and runs
the risk-score skill when it opens.

| #  | What a player gets                           | Estimate |
| -- | -------------------------------------------- | -------- |
| 1  | Home opens offline                           | 16       |
| 2  | A deploy doesn't break an open tab           | 8        |
| 3  | "Play one more" comes from the day's puzzles | 8        |
| 4  | The day's puzzles open offline               | 16       |
| 5  | A hung connection doesn't leave you waiting  | 8        |
| 6  | Earlier days' puzzles stay, up to 50         | 8        |
| 7  | Offline Home shows what you can play         | 8        |
| 8  | A solve made offline is kept and sent        | 16       |
| 9  | You see when your solves are saved           | 4–8      |
| 10 | A new player can name themselves offline     | 4        |
| 11 | Hints work offline                           | 4        |
| 12 | The next page is ready before you tap it     | 4–8      |

Kasper has agreed the overruns on 1, 4 and 8 (2026-12-26). Each is a new
mechanism that reaches several places, and splitting it would leave halves of
one goal: a queue without its dialog, or the reverse.

1. **Home opens offline.** The service worker, its build manifest and its
   registration. It stores the build's assets and offline Home, and serves that
   Home when a page can't be reached or a form can't be sent, in which case the
   way back is the page the form was on. It refreshes offline Home when what it
   carries changes (above). CI starts checking the 5 KB service worker budget.
2. **A deploy doesn't break an open tab.** Pages carry their build version, and
   the assets of builds still in use are kept.
3. **"Play one more" comes from the day's puzzles.** The server picks the day's
   set (10 random unsolved puzzles plus the daily) and keeps it in a signed
   cookie. "Play one more" and Home's random card pick from it, and fall back to
   today's pick once the set is solved. A new player's unsolved onboarding
   puzzles take the first places, so the next puzzle is in the set (decision
   77).
4. **The day's puzzles open offline.** The set is cached in the background when
   idle, never on Save-Data, and the browser is asked to keep it. It refreshes
   with the player, as offline Home does. Until 6, a new day's set replaces the
   last. Until 8 (10 without a name), a board solved offline shows no dialog;
   its URL keeps the solve, so reloading it online offers to save it.
5. **A hung connection doesn't leave you waiting.** The cached page after ~400
   ms for a fresh board, or after ~3 s for any other URL of the puzzle. With
   nothing cached, offline Home after ~3 s.
6. **Earlier days' puzzles stay, up to 50.** Over that, solved ones go first,
   then the oldest.
7. **Offline Home shows what you can play.** A plain list of the puzzles on the
   device. It dims links that need a connection, and once online offers to take
   the player back to the page they wanted.
8. **A solve made offline is kept and sent.** After ~5 s without an answer the
   solve is queued on the device, and the dialog says "Saved on this device"
   with placeholder stars, "Next puzzle" and "More puzzles". It is sent once the
   connection is back, and only ever counts once. "Next puzzle" is an unsolved
   puzzle that is on the device. Login and logout send waiting solves first
   (above). For players with a name.
9. **You see when your solves are saved.** The open dialog turns to "Saved", and
   offline Home says how many are waiting.
10. **A new player can name themselves offline.** The name form shows on the
    device, and the name is queued with the solve.
11. **Hints work offline.** The solver is already on the device from 1. This
    queues the hint's spend and uses the smaller offline search budget.
12. **The next page is ready before you tap it.** Prefetch for the likely next
    page. It doesn't depend on the rest and can move. Its mechanism is open in
    design.md and gets settled in its own spec.

The last PR to land deletes the TODO items "Playing keeps working offline" and
"The next page should be ready before you tap it".

## Working beside levels and stars

The rolling level ([levels.md](docs/cloudflare-move/levels.md#a-rolling-level))
and [stars.md](docs/cloudflare-move/stars.md) also change the puzzle page and
the solve flow. Offline touches those in few places:

- 4 changes where the board reads its starting URL, and which level is cached
  follows the rolling level once it lands.
- 8 adds one branch after a solve is posted, and a dialog loaded only when it is
  needed. Stars item 1 edits the same function, so whichever lands second
  rebases.
- 10 and 11 each touch one existing form or dialog.

1, 2 and 5–7 leave the puzzle page's code alone, and 3 only changes where "Play
one more" goes. Nothing waits for the rolling level. Star rules can change
freely: the offline dialog shows no computed stars, and the server scores a
queued solve when it arrives.

## Budgets

Measured on this branch, gzipped:

- **Puzzle page JS:** 28.4 KB of 40, so the ≤ 5 KB for offline fits.
- **Tutorial JS:** 28.4 KB of 30. It shares the puzzle page's board, so offline
  code must stay under 1.6 KB there or load only when needed.
- **Entry CSS:** 15.2 KB of 16.
- **Home:** no JS today. It gets only the small script that registers the
  service worker. The code that sends waiting solves loads once a service worker
  is in charge, on Home and every other page.

## Risks to settle early

- **Rollback at the switch.** A service worker outlives a switch back to the
  Deno app, and would serve the new app's cached pages on `skub.app` whenever a
  load is slow or fails. The rollback plan doesn't cover this. Before the switch
  the Deno app needs a `/sw.js` that removes it, and we need to decide what
  happens to solves still waiting. PR 1 adds it to the runbook as a
  precondition.
- **Testing in WebKit.** The mobile e2e project runs WebKit, and the spike only
  tested Chromium. PR 1 finds out whether WebKit can run these tests. If not,
  the offline tests get a mobile Chromium project.
- **Testing a hang.** Playwright's offline mode fails requests at once rather
  than hanging them, and our rules ban mocked routes. The likely answer is a
  small local proxy between the test and the preview that can stall or drop a
  response. Untested, including whether WebKit's secure cookies and the app's
  origin check allow it; settled in PR 5.
- **Testing a deploy.** An open tab surviving a deploy needs two builds on one
  address, and each push gets its own. PR 2 settles how, by hand on the branch
  preview if need be.

## Non-goals

- Writes other than solves (with their name) and hints. The tutorial, the level
  choice, ratings, feedback, the profile and the editor need a connection.
- Caching the tutorial, the whole archive, the high score, solutions or the
  profile. Opening one offline lands on offline Home, with no extra text about
  login.
- Showing waiting solves on other cached pages (decision 33).
- Changes to the puzzle page's look, stars or levels.
- Offline support in the Deno app, beyond the rollback fix.
