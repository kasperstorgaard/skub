# Offline: the plan for rollout step 5

Docs only. The stack that makes `web/` work offline, for Kasper to agree before
anything is built. The behaviour is already decided in
[design.md, Offline](docs/cloudflare-move/design.md#offline) and decisions 32–36,
49, 55 and 75. This spec orders it into PRs and lists what is still open.

## Problem

Lose the connection today and the next page is a browser error, and a solve is
only offered for saving again. Players on trains and in tunnels should keep
playing, and never lose a solve.

## Approach

A hand-written service worker keeps Home and a small daily set of puzzles on the
device, and queues the solves made without a connection. The server still
renders every page and stays the source of truth. Online, pages still come from
the network, and without JS nothing changes.

Three details the design leaves out, needed because a cached page is one document
served for any URL of its puzzle:

- **Pages are cached at an explicit level** (`?level=`), never from what the
  player happened to visit. A bare URL can hold the level picker, or redirect to
  the remembered level once that lands, and a visited one can hold a celebration.
- **The board reads its moves and level from the address bar** when it starts,
  not from the URL it was cached at.
- **Cached pages carry the player's name and theme**, so logging in or out clears
  them. Waiting solves are sent first, so they land on the player who made them.

## Stack (bottom first)

Scores are rule 13 estimates by hand, since there is no diff to score. They count
`web/` as narrow (decision 64). Each PR gets its own spec, brings its
[offline e2e](docs/cloudflare-move/harness.md#offline-e2e) scenarios, and runs
the risk-score skill when it opens.

| #  | What a player gets                              | Estimate |
| -- | ----------------------------------------------- | -------- |
| 1  | Home opens offline                              | 8–16     |
| 2  | A deploy doesn't break an open tab              | 8        |
| 3  | "Play one more" comes from the day's puzzles    | 8        |
| 4  | The day's puzzles open offline                  | 8–16     |
| 5  | A hung connection doesn't leave you waiting     | 4–8      |
| 6  | Earlier days' puzzles stay, up to 50            | 4        |
| 7  | Offline Home shows what you can play            | 4        |
| 8  | A solve made offline is kept and sent           | 16       |
| 9  | You see when your solves are saved              | 4–8      |
| 10 | A new player can name themselves offline        | 4        |
| 11 | Hints work offline                              | 4        |
| 12 | The tutorial can be finished offline            | 4        |
| 13 | You can change level offline                    | 4        |
| 14 | The next page is ready before you tap it        | 4–8      |

1. **Home opens offline.** The service worker, its build manifest and its
   registration. It stores the build's assets and offline Home, and serves that
   Home when a page can't be reached.
2. **A deploy doesn't break an open tab.** Pages carry their build version, and
   the assets of builds still in use are kept.
3. **"Play one more" comes from the day's puzzles.** The server picks the day's
   set (10 random unsolved puzzles plus the daily) and keeps it in a signed
   cookie. "Play one more" and Home's random card pick from it. A new player's
   unsolved onboarding puzzles take the first places, so the next puzzle is
   always in the set.
4. **The day's puzzles open offline.** The set and the tutorial are cached in the
   background when idle, never on Save-Data. Logging in or out clears them. Until
   6, a new day's set replaces the last.
5. **A hung connection doesn't leave you waiting.** The cached page after
   ~400 ms, or offline Home after ~3 s.
6. **Earlier days' puzzles stay, up to 50.** Over that, solved ones go first,
   then the oldest.
7. **Offline Home shows what you can play.** Links that need a connection are
   dimmed, and once online it offers to take the player back to the page they
   wanted.
8. **A solve made offline is kept and sent.** After ~5 s without an answer the
   solve is queued on the device, and the dialog says "Saved on this device" with
   placeholder stars, "Next puzzle" and "More puzzles". It is sent once the
   connection is back, and only ever counts once. For players with a name.
9. **You see when your solves are saved.** The open dialog turns to "Saved", and
   offline Home says how many are waiting.
10. **A new player can name themselves offline.** The name form shows on the
    device, and the name is queued with the solve.
11. **Hints work offline.** The solver is already on the device from 1. This
    queues the hint's spend and uses the smaller offline search budget.
12. **The tutorial can be finished offline.** Its solve and "I'm ready" are
    queued.
13. **You can change level offline.** The picker's choice opens that level on the
    cached page, and the choice is queued.
14. **The next page is ready before you tap it.** Prefetch for the likely next
    page. It doesn't depend on the rest and can move. Its mechanism is open in
    design.md and gets settled in its own spec.

1 and 4 may score 16, since each is a new mechanism that reaches several pages. 8
most likely does: a queue without its dialog, or the reverse, would be halves of
one goal.

The last PR to land deletes the TODO items "Playing keeps working offline" and
"The next page should be ready before you tap it".

## Working beside levels and stars

The rolling level ([levels.md](docs/cloudflare-move/levels.md#a-rolling-level))
and [stars.md](docs/cloudflare-move/stars.md) also change the puzzle page and the
solve flow. Offline touches those in few places:

- 4 changes where the board reads its starting URL.
- 8 adds one branch after a solve is posted, and a dialog loaded only when it is
  needed. Stars item 1 edits the same function, so whichever lands second
  rebases.
- 10 to 13 each touch one existing form or dialog.

1–3 and 5–7 leave the board and the solve flow alone, though 3 changes where "Play
one more" goes. Only 13 has to wait for the rolling level, because that rewrites
the picker. Star rules can change freely: the offline dialog shows no computed
stars, and the server scores a queued solve when it arrives.

## Budgets

Measured on this branch, gzipped:

- **Puzzle page JS:** 28.4 KB of 40, so the ≤ 5 KB for offline fits.
- **Tutorial JS:** 28.4 KB of 30. It shares the puzzle page's board, so offline
  code must stay under 1.6 KB there or load only when needed.
- **Entry CSS:** 15.2 KB of 16.
- **Home:** no JS today. It gets only the small script that registers the service
  worker.

## Risks to settle early

- **Rollback at the switch.** A service worker outlives a switch back to the Deno
  app, and would keep serving the new app's cached pages on `skub.app`. The
  rollback plan doesn't cover this. Before the switch the Deno app needs a
  `/sw.js` that removes it, and we need to decide what happens to solves still
  waiting. Added to the runbook with PR 1.
- **Testing in WebKit.** The mobile e2e project runs WebKit, and the spike only
  tested Chromium. PR 1 finds out whether WebKit can run these tests. If not, the
  offline tests get a mobile Chromium project.
- **Testing a hang.** Playwright's offline mode fails requests at once rather than
  hanging them, and our rules ban mocked routes. The likely answer is a small
  local proxy between the test and the preview that can stall or drop a response.
  Untested; settled in PR 5.

## Open questions for Kasper

1. **Can 1, 4 and 8 go to 16 if they score that?** Recommended: yes. The
   alternative is splitting them into parts that do nothing on their own.
2. **Start before the rolling level?** Recommended: yes, with 1–7 while the button
   sketch is pending, then the rest in order, holding only 13 for it.
3. **Which writes work offline?** Recommended: solves with their name, hints, the
   tutorial and the level choice. Ratings, feedback, the profile and the editor
   need a connection.
4. **Is offline Home enough for login?** The rollout wants login "said plainly as
   online-only". The profile page isn't cached, so tapping it offline lands on
   offline Home. Recommended: no extra text about login.
5. **Can you test on an iPhone at PR 8?** We don't know if Safari keeps the
   progress cookie when a queued solve is sent. If it doesn't, the send has to
   work differently.

## Non-goals

- Caching the whole archive, the high score, solutions or the profile.
- Drafting or submitting boards offline.
- Showing waiting solves on other cached pages (decision 33).
- Changes to the puzzle page's look, stars or levels.
- Offline support in the Deno app, beyond the rollback fix.
