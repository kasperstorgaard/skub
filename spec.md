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

The design leaves out some details, needed because a cached page is one document
served for any URL of its puzzle:

- **Pages are cached as a fresh board at an explicit level** (`?level=`), never
  from what the player happened to visit. A bare URL can hold the level picker,
  or redirect to the remembered level once that lands, and a visited one can hold
  a celebration. The level is the authored one until the rolling level lands,
  then the remembered one.
- **The board reads its moves and level from the address bar** when it starts,
  not from the URL it was cached at. A bare link opens at the cached level.
- **Only a fresh board may come from the cache early.** A URL with moves or a
  dialog in it waits for the server up to ~3 s, because the name form and the
  celebration are the server's. Otherwise a slow connection would hide them from
  a player who is online. After that, or if the request fails, it gets the cached
  page too. A slow connection can therefore skip the level picker and open the
  cached level. That is accepted: the rolling level makes the picker a first-time
  thing.
- **Cached pages carry the player's name, theme and stats.** Taking a name,
  changing theme or remembered level, and logging in or out refresh everything cached, offline Home
  included. Offline Home also refreshes with each day's set.
- **Waiting solves stay with the player who made them.** They are sent before a
  login or logout. If they can't be sent, a login goes ahead and they count for
  the account. A logout doesn't, and says why: afterwards they would land on a new
  player and name them for good.

## Stack (bottom first)

Scores are rule 13 estimates by hand, since there is no diff to score. They count
`web/` as narrow (decision 64). Each PR gets its own spec, brings its
[offline e2e](docs/cloudflare-move/harness.md#offline-e2e) scenarios, and runs
the risk-score skill when it opens.

| #  | What a player gets                              | Estimate |
| -- | ----------------------------------------------- | -------- |
| 1  | Home opens offline                              | 16       |
| 2  | A deploy doesn't break an open tab              | 8        |
| 3  | "Play one more" comes from the day's puzzles    | 8        |
| 4  | The day's puzzles open offline                  | 16       |
| 5  | A hung connection doesn't leave you waiting     | 8        |
| 6  | Earlier days' puzzles stay, up to 50            | 8        |
| 7  | Offline Home shows what you can play            | 8        |
| 8  | A solve made offline is kept and sent           | 16       |
| 9  | You see when your solves are saved              | 4–8      |
| 10 | A new player can name themselves offline        | 4        |
| 11 | Hints work offline                              | 4        |
| 12 | The tutorial works offline                      | 8        |
| 13 | You can change level offline                    | 4        |
| 14 | The next page is ready before you tap it        | 4–8      |

1. **Home opens offline.** The service worker, its build manifest and its
   registration. It stores the build's assets and offline Home, and serves that
   Home when a page can't be reached. It refreshes offline Home when what it
   carries changes (above). CI starts checking the 5 KB service worker
   budget.
2. **A deploy doesn't break an open tab.** Pages carry their build version, and
   the assets of builds still in use are kept.
3. **"Play one more" comes from the day's puzzles.** The server picks the day's
   set (10 random unsolved puzzles plus the daily) and keeps it in a signed
   cookie. "Play one more" and Home's random card pick from it, and fall back to
   today's pick once the set is solved. A new player's unsolved onboarding puzzles
   take the first places, so the next puzzle is always in the set. That amends
   decision 55, which has no onboarding puzzles in the set.
4. **The day's puzzles open offline.** The set is cached in the background when
   idle, never on Save-Data, and the browser is asked to keep it. It refreshes with
   the player, as offline Home does. Until 6, a new
   day's set replaces the last. Until 8 (10 without a name), a board solved
   offline shows no dialog; its URL keeps the solve, so reloading it online
   offers to save it.
5. **A hung connection doesn't leave you waiting.** The cached page after
   ~400 ms for a fresh board, or after ~3 s for any other URL of the puzzle. With
   nothing cached, offline Home after ~3 s.
6. **Earlier days' puzzles stay, up to 50.** Over that, solved ones go first,
   then the oldest.
7. **Offline Home shows what you can play.** It lists the cached puzzles
   (question 3), dims links that need a connection, and once online offers to take
   the player back to the page they wanted.
8. **A solve made offline is kept and sent.** After ~5 s without an answer the
   solve is queued on the device, and the dialog says "Saved on this device" with
   placeholder stars, "Next puzzle" and "More puzzles". It is sent once the
   connection is back, and only ever counts once. "Next puzzle" is an unsolved
   puzzle that is on the device. A form sent before the page is ready still goes
   straight to the network. For players with a name.
9. **You see when your solves are saved.** The open dialog turns to "Saved", and
   offline Home says how many are waiting.
10. **A new player can name themselves offline.** The name form shows on the
    device, and the name is queued with the solve.
11. **Hints work offline.** The solver is already on the device from 1. This
    queues the hint's spend and uses the smaller offline search budget.
12. **The tutorial works offline.** Its steps are separate server pages today, so
    each is cached. The solved step depends on the player's moves, so it has to
    show on the device. Its solve and "I'm ready" are queued.
13. **You can change level offline.** The picker's choice opens that level on the
    cached page, and the choice is queued.
14. **The next page is ready before you tap it.** Prefetch for the likely next
    page. It doesn't depend on the rest and can move. Its mechanism is open in
    design.md and gets settled in its own spec.

1, 4 and 8 are each a new mechanism that reaches several places. Splitting them
would leave halves of one goal: a queue without its dialog, or the reverse.

The last PR to land deletes the TODO items "Playing keeps working offline" and
"The next page should be ready before you tap it".

## Working beside levels and stars

The rolling level ([levels.md](docs/cloudflare-move/levels.md#a-rolling-level))
and [stars.md](docs/cloudflare-move/stars.md) also change the puzzle page and the
solve flow. Offline touches those in few places:

- 4 changes where the board reads its starting URL, and which level is cached
  follows the rolling level once it lands.
- 8 adds one branch after a solve is posted, and a dialog loaded only when it is
  needed. Stars item 1 edits the same function, so whichever lands second
  rebases.
- 10, 11 and 13 each touch one existing form or dialog, and 12 the tutorial's.

1, 2 and 5–7 leave the puzzle page's code alone, and 3 only changes where "Play one
more" goes. Only 13 has to wait for the rolling level, because that rewrites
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
  app, and would serve the new app's cached pages on `skub.app` whenever a load is
  slow or fails. The rollback plan doesn't cover this. Before the switch the Deno
  app needs a
  `/sw.js` that removes it, and we need to decide what happens to solves still
  waiting. PR 1 adds it to the runbook as a precondition.
- **Testing in WebKit.** The mobile e2e project runs WebKit, and the spike only
  tested Chromium. PR 1 finds out whether WebKit can run these tests. If not, the
  offline tests get a mobile Chromium project.
- **Testing a hang.** Playwright's offline mode fails requests at once rather than
  hanging them, and our rules ban mocked routes. The likely answer is a small
  local proxy between the test and the preview that can stall or drop a response.
  Untested, including whether WebKit's secure cookies and the app's origin check
  allow it; settled in PR 5.
- **Testing a deploy.** An open tab surviving a deploy needs two builds on one
  address, and each push gets its own. PR 2 settles how, by hand on the branch
  preview if need be.

## Open questions for Kasper

1. **Can 1, 4 and 8 go over budget, to 16?** Recommended: yes. The alternative is
   splitting them into parts that do nothing on their own.
2. **Start before the rolling level?** Recommended: yes, with 1–7 while the button
   sketch is pending, then the rest in order, holding only 13 for it.
3. **Should offline Home list the puzzles on the device?** Home links only the
   daily, one random puzzle and the archive, so most of the 50 would be out of
   reach. Recommended: yes, a plain list. Without it, "Next puzzle" is the only
   way to them, and 6 is worth little.
4. **Which writes work offline?** Recommended: solves with their name, hints, the
   tutorial and the level choice. Ratings, feedback, the profile and the editor
   need a connection.
5. **Is offline Home enough for login?** The rollout wants login "said plainly as
   online-only". The profile page isn't cached, so tapping it offline lands on
   offline Home. Recommended: no extra text about login.
6. **Can you test on an iPhone at PR 8?** We don't know if Safari keeps the
   progress cookie when a queued solve is sent. If it doesn't, the send has to
   work differently.

## Non-goals

- Caching the whole archive, the high score, solutions or the profile.
- Drafting or submitting boards offline.
- Showing waiting solves on other cached pages (decision 33).
- Changes to the puzzle page's look, stars or levels.
- Offline support in the Deno app, beyond the rollback fix.
