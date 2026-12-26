# TODO

Standing backlog — things agreed as worth doing, but not scheduled. Not a spec;
each item needs its own `spec.md` when it gets picked up.

Lifecycle: picking an item up leaves it here while the branch and `spec.md`
exist. The PR that finishes it deletes the item in the same change; `specs/` is
the record of what was built, this file is only what remains. An item that turns
out not worth doing is deleted too, with the reason in the commit message. If a
PR finishes only part of an item, trim the item to what is left.

## Scoring

- **Stars reward the harder levels** (plan:
  [stars.md](docs/cloudflare-move/stars.md)). Today every level earns the same
  1–3 stars (solve, perfect, pioneer), so an easy solve scores like a hard one.
  Agreed with Kasper (2026-12-25), replacing the per-level stars in levels.md
  and decision 67, and amending decision 70:
  - **Stars:** at the puzzle's top level (hard, or medium/easy when that's the
    hardest it offers) 3 for perfect, 2 within 1–2 moves of perfect, 1
    otherwise. Medium below the top: 2 for perfect, else 1. Easy below the top:
    always 1.
  - **A puzzle's best stars count,** whatever level earned them: a 1-star hard
    never replaces a 2-star medium (decision 70 kept the highest level's).
  - **Pioneer leaves the stars:** its own icon, earned only at the puzzle's top
    level (as for 3 stars), within 1 move of perfect. The first X players on a
    path earn it. X is set by hand (a plain Cloudflare variable, decision 69),
    starting at 1, so today it is still unique. Judged once, when the solve is
    stored, and never taken back. Worth 50 points on that level's weekly and
    all-time boards. Its icon is Phosphor's `path`, redrawn as a stroke so it
    draws in (`stroke-dashoffset`, CSS only, after the stars land; drawn at once
    under reduced motion).
  - **Past stars stay as earned,** except that an old pioneer star becomes the
    icon; new solves use the new rule.

- **Revamp scoring now that we have better data.** Weight fitting was previously
  blocked on label count. That block is gone.

  Store as of 2026-09-03: **163 rated candidates**, of which **96 carry stored
  scoring, all at `calibrationVersion 5.0.0`** — one uniform, directly
  comparable fitting set. Route-level tagging has grown from 17 boards to **84
  boards / 282 tagged routes** (interesting 114, boring 72, too-easy 53, unique
  43).

  Last measured board-level fit is **ρ = 0.302 at n=119**
  (`scoring/reports/rating-separation-v5.0.0.md`, 2026-08-30). Not yet re-run at
  n=163 — `bun run check-calibration` (in `web/`) needs ~15+ min when the solve
  cache is cold for new boards, so budget for it.

  **Preliminary route-level finding (2026-09-03, boards as the unit of analysis
  — sign test over per-board means, so it is not inflated by boards contributing
  many route pairs):**

  - The composite **separates `too-easy` from `interesting`** — on 10 of 11
    boards the too-easy route scores lower (p = 0.012). This confirms the
    earlier small-sample read at scale, and supports using `min` as a too-easy
    gate.
  - The composite **does not separate `boring` from `interesting`** — 44% of
    boards, p = 0.81. Dullness remains invisible to it.
  - Three metrics do show a consistent direction on `boring` routes, all _lower_
    than on interesting ones: `coverage` (20% of boards higher, p = 0.035),
    `deception` (17%, p = 0.039), `totalDistance` (24%, p = 0.049).
    **Suggestive, not conclusive** — n = 12–17 boards each, uncorrected for
    multiple comparisons, and right at the significance boundary. Worth
    designing a dullness term around, not worth trusting as a fitted weight.
    Note all three were dropped from the composite in v3 on _board-level_ ρ; the
    per-solution thesis predicts exactly this, that averaging over routes
    destroyed them.

  **Structural blocker found while measuring:** 13 of 23 metrics have **zero
  within-board variance** — `uniqueSolutions`, `wallUtilization`, `deadSpace`,
  `puckPathVariety`, `clumping`, `emptyRegion`, `wallSymmetry`,
  `firstMovePrecision`, `searchProfile`, `isolationGap`, `nearMissCount` are
  board-level values copied into every route's block. A per-route composite
  therefore has only ~10 real inputs, and per-route dead space genuinely does
  not exist yet. This makes the `unusedQuadrants` idea a prerequisite rather
  than a nice-to-have.

  Re-read the calibration history before re-weighting — several past conclusions
  were fit to a one-directional `too-easy` bias that the board/route tag split
  has since corrected.

## Hosting

- **Skub keeps running after Deno Deploy shuts down.** Deno joined Cloudflare
  (announced 2026-10-09): Deno Deploy shuts down in about six months, and the
  Deno runtime gets bug-fix and security releases for a year, then development
  ends. Everything hosted on Deploy needs a new home: the app itself, Deno KV
  (users, solutions, stats — a data migration, not just a redeploy), env vars
  and secrets, the preview deployments whose `deployment_status` events drive
  the e2e workflow, the OTEL traces the perf work reads, and the region setting.
  The `skub.app` DNS is already on Cloudflare. The runtime end means the stack
  choice (Deno, Fresh, `deno test` / `fmt` / `lint`) is on the table too, on a
  longer clock. Cloudflare's path is Workers and Durable Objects (self-hostable
  via workerd merged with Deno's celld).

  Runtime target: [workerd](https://github.com/cloudflare/workerd). Lean: host
  on Cloudflare Workers and move the toolchain to Bun (tests, formatting,
  linting, tasks), since Deno's development ends. Open question is the store.
  What skub relies on in Deno KV: atomic multi-key writes with versionstamp
  checks (a solution under four index keys), optimistic-concurrency retries on
  shared counters (path groups), ordered prefix scans (`listUserSolutions`,
  solutions by puzzle, canonical groups), and read-after-write on the solve
  POST.

  The data migration leaves the bot `user` records behind: over a million
  default records from before GETs stopped writing to KV (#244), with no name,
  theme or skill level, no solution and no login. The hourly backup's file is
  the natural source for the move; after it, the backup reads `user` whole.

  - **Workers KV:** eventually consistent (~60 s), no atomics — breaks the solve
    flow and stats. Fine only for cache-like data such as the manifest.
  - **D1 (SQLite):** the most direct port. Index keys become one table with
    indexes, prefix scans become `WHERE`, stats retries become one `UPDATE`.
    Single primary region with read replicas, like KV in Virginia today, which
    cookie-first GETs already sidestep.
  - **Durable Objects + SQLite:** strongly consistent per object, no retry logic
    (e.g. one object per puzzle, one per user). A bigger data-model rethink, but
    it's what celld runs, so managed and self-hosted stay interchangeable.

  Lean: Durable Objects — it's the model Ryan Dahl's celld is built around and
  what Cloudflare's self-hosting path centres on. D1 stays the fallback if the
  redesign proves too big.

- **E2E runs start from clean data.** Today every preview deployment shares one
  KV database (`{app-id}-preview`), so runs that overlap across a stack, and
  runs cancelled before teardown, leave data the next run sees: a fixed test
  name on a shared puzzle (`e2ellie` on karla) can show up twice, or drop out of
  the solutions page's first six. On the next provider, each run gets a clean
  database, either fresh from the start or cleaned by a script before it runs.

## Performance

- **The site should feel instant.** Pages are 6 KB of HTML, yet first paint is
  1–2.5 s and every navigation re-downloads the scripts and fonts. Target: first
  paint under a second, in-site navigation indistinguishable from a static site.
  Specs with budgets and order exist on the `perf/*` branches; the first one
  holds the measured baseline.

- **The entry CSS fits in 15 KB again.** The stars stack pushed it to 15.0 KB
  gzipped, and the budget in `scripts/check-css.ts` went up to 16 to let the
  stack land. Trim what the rewrites left behind (unused utilities, one-off
  arbitrary values) and put the budget back to 15.

- **The next page should be ready before you tap it.** Prefetch likely
  destinations on hover or touch-down so the puzzle appears the moment the card
  is pressed. Comes after the server work above, so a prefetched page is cheap
  and the server is measured before prefetch hides it.

## UI

- **A launch banner says what changed.** When the new app goes live, a
  dismissible banner lists what returning players will notice: levels replace
  Flash, the high score is per level, the retro themes are gone, and a few
  puzzles play offline. It gives an email address to report issues to, for what
  the feedback dialog can't carry (a page that won't load, a lost solve).
  skub.app has no inbound mail yet, so the address needs one first (Cloudflare
  Email Routing, since DNS is there), set up before the switch (rollout.md,
  switch runbook).

- **Home's stats show what you just earned** (`web/` only). When the stats load
  with more stars or pioneers than last time, the new ones animate in. It pairs
  well with offline: solves made on the way are sent once back online, and Home
  shows what they earned. Needs a note of the counts last seen, in a cookie the
  server sets. Kasper's idea, not designed yet.

- **Home's random puzzle can be shuffled** (`web/` only). An icon button by the
  random card gives another one, as on offline Home. Home already picks a new
  one on every load, so without JS it can be a link to Home. Kasper's idea.

- **The board and the cards show the level played** (plan for the board:
  [A rolling level](docs/cloudflare-move/levels.md#a-rolling-level)). Nothing on
  the board says which level is played, and a solved puzzle's card (archive,
  calendar, home) doesn't name the level its stars are from. A plain label
  beside the score badge looked wrong, and the moves / best counter isn't in a
  good spot either, so the two get one design pass together (a sketch first),
  folding in "The score badge reads at a glance" below. On the board the level
  is planned as a button that opens the picker (decision 76). Tried and
  rejected: a muted label, a stat line under the title, a bar under the board,
  and a smaller label-over-badge column; closest was the label over the badge
  with the target raised like a price's cents. Parked work: #497, #498. Not now
  for the cards (2026-12-25): no design worked, so they name no level; the
  board's button waits on a sketch.

- **The hint dialog reads as tight as the rest.** Its wording grew per state and
  drifted: "You've gone a bit off track" grades the play, "(optimal is N)" reads
  like a score, full stops come and go, and "Found it" isn't bold like the other
  headings. One voice, facts only, as short as the Flash dialog.

- **Buttons and Flash have character, not gloss.** Full-gradient button
  backgrounds and the loud Flash styling read as generic AI design. Draw
  character from Open Props instead (shapes, borders, shadows, easing, type),
  and tone down how much of the UI Flash takes up.

- **Flash is called what it is.** Flash stays the path for new players, but the
  name doesn't say what it does. It likely becomes easy mode, or another name
  that reads as "an easier version of this puzzle". Copy, toggle and the
  solutions tab follow. "Flash on feels alive" (below) pulls the other way, so
  decide its fate with the rename.

- **A solution says when it was found.** The solutions page shows who claimed
  each path and how many moves it takes; it doesn't say when.

- **On mobile, all puzzles are one feed to flick through.** A snap-scrolling
  feed of puzzle cards, newest first, that reads as one seamless list. The card
  in view keeps `?date=` current, so going back from a puzzle returns to the
  same spot. Without JS it's paginated, with a link to earlier puzzles.
  Tentative: use lazy loading infinite scroll with a transform sentinel (sized
  from the known total to the cards still to come) as a progressive improvement
  on the no-JS pagination. Desktop keeps the month calendar, which still needs a
  visual pass too.

- **Flash on feels alive.** While Flash is on, the bolt in the toolbar gives off
  a slow trickle of particles. Subtle, never distracting, and off under reduced
  motion.

- **A solve saves as the variant it was played.** (Fixed by design in the
  Cloudflare rebuild: decision 28.) Turning Flash on and going back in the
  browser can bring back the regular board from the back/forward cache, with the
  Flash cookie set. The solve POST reads the variant from the cookie, puts the
  Flash start in front of the regular moves, and rejects the solve ("Couldn't
  save your solution"), or now and then saves it as Flash. Two tabs, one with
  Flash on, do the same. The page should send the variant it played (JSON field,
  hidden form input), and the server should build and check the moves from that,
  using the puzzle's own Flash start.

- **Undo and redo are easy to hit with a mouse.** Check whether the desktop
  toolbar's buttons, sized like the editor's, are too small for quick undo/redo,
  and size them up if so.

- **A celebration that feels like a win.** The stars now fly in as the payoff;
  the wording is what's left (factual, never grading the play). A solve longer
  than the shortest gets a soft line that also teaches the score badge, e.g. "If
  you're curious, the shortest possible path is 4 moves", so "6/4" reads right
  from then on.

- **The score badge reads at a glance.** It shows moves played over your best
  (`3/9`). Figure out whether it reads better flipped, your best first and the
  live count on the right, beside the stars you've earned. Flipped, the slash
  reads as a ratio, so it likely needs another shape, e.g. a small "best 9" by
  the stars. The celebration item's "6/4" example assumes the old badge.

- **A puzzle grows into its page.** Clicking a puzzle card makes its board into
  the full page's board. Native cross-document view transitions
  (`@view-transition { navigation: auto }`, no router, no JS), with a
  `view-transition-name` per puzzle, unique per page. Unsupported browsers just
  navigate; reduced motion is instant. The thumbnail may need more detail so the
  hand-off doesn't jump. Kasper's idea (2026-12-25). A product change, so after
  the switch unless he says otherwise (decision 58). Other transitions, e.g.
  zoning in on a board page, need a sketch.

- **Styling speaks the design system.** Sizes are design-system tokens (the
  `fl-*` spacing, type and radius scales), not loose rems and ems in arbitrary
  values (`text-[1.25rem]`, `auto-rows-[2.5rem]`, `min-w-[16ch]`; ~60 across 17
  files) or in the CSS. Repeated patterns become atom-level components instead
  of copied class strings: the tool button and its pearl variant (Flash, the
  editor's Play, the preview's Edit), the set-apart gap with its hand-written
  grid tracks per toolbar, and the nudge under the board (tutorial, Flash,
  editor, preview — already drifting).

  A ratchet keeps it from coming back: a CI check (beside `check-css`) counts
  the loose rem/em values and fails when the count goes up, and lowering the
  stored baseline is part of any PR that removes some. New code can't add debt;
  the cleanup can land piece by piece.

## Play

- **A stuck player can step down a level.** With Flash gone, a player stuck on
  hard has no in-play way to an easier level until the level button lands
  (decision 76); they reopen the puzzle and pick again. A nudge during play
  could offer the next level down. Careful with tone: it can read as "this is
  too hard for you". Copy states facts, never grades, and it only ever points
  down.

- **A first solver names themselves inside the celebration.** After the switch,
  the name form and the celebration become one outcome view: solving as a new
  player asks for a name where the stars would be, instead of a separate form.

- **Flash makes a puzzle noticeably easier.** Flash plays a fixed share of the
  opening (`getFlashStartLength`: 1 move from 5, 2 from 8, 3 from 10), and on
  many puzzles that barely helps: the hard part is often later, so a few moves
  off the front changes little. Check how much easier Flash boards actually are,
  for example by scoring the board from the Flash start, and play more of the
  solution where it doesn't help.

- **Flash starts can be chosen by hand.** Today each puzzle's Flash start is
  generated on promotion: the opening moves of the solver's first optimal
  solution. Let Kasper or helpers pick a more interesting starting point
  instead, for example in the editor or on the candidate page.

- **The spot under the board always offers the next step.** One lead-in line and
  one action, picked by state in a fixed order, with one wording per state: new
  players get the tutorial, stuck players get Flash, a replay of a solved puzzle
  offers Rate, a fresh solve offers See solutions. The sidebar becomes footer
  and navigation only. The editor already works this way ("Happy with it? Send
  it in").

- **Builders send a puzzle in once they've solved it themselves.** The preview
  page offers "Send it in" after the builder solves their own puzzle there, so
  what gets sent is proven playable. The editor's nudge stays as the shortcut.

- **Builders see where Flash starts.** A Flash mode in the editor marks the cell
  the computed Flash start lands the puck on with a Flash icon, so the builder
  knows where Flash players begin while shaping the board.

- **Flash solves get stats of their own.** The solutions page's Flash tab lists
  them by path, worked out from the solves; they still have no stats, so the
  celebration can't compare a Flash solve against other Flash solves.

- **The Flash tab lists every Flash solve.** It groups the puzzle's solutions
  read oldest first, up to 1,000, so once a puzzle has more, new Flash solves
  never show. Flash solves need an index of their own, or a group like full
  solves have.

- **A player's first stars come with an explainer.** The first celebration a
  player sees says what stars are and how to earn them: how they're earned (see
  "Stars reward the harder levels"), and that a puzzle's stars are your best
  solution's, not a sum.

- **A first solve feels celebrated.** Today a player's first solve, with no name
  yet, gets the plain name dialog ("Solved!", a name field, Post), while every
  later solve gets the celebration. The first one deserves at least as much
  payoff, so borrow from the celebration where it fits, but it doesn't need to
  match it: it keeps its own job of posting the solution under a name. Without
  JS it stays a plain form.

- **Picking a name feels like giving nothing up.** The first solve asks for a
  name, and that's fine: it isn't the barrier. The moment should read as nothing
  to lose, no account, no email, nothing tied to it but your solutions, so
  players pick one rather than reach for "Not now".

- **A player's name is theirs alone.** Permanence is delivered on the new app
  (the profile shows a set name read-only); Deno renames freely until the
  switch.

  What's left is collisions: nothing stops two players picking the same name
  today, and a permanent name makes a clash permanent too. Claim names
  atomically when picked, so one name is one player.

- **Every player sees how others solved a puzzle.** Showcase other people's
  solutions where players already are, for new and old players alike, instead of
  behind the highscore page where few find them. Stands on its own; the tiered
  unlock in the stars item can layer on later.

- **Playing keeps working offline.** Solves and progress save to the device
  (IndexedDB) and sync to the server once back online, so a dropped connection
  never loses a solve. Not Linear's model as is: IndexedDB is client-only, and
  the game has to work without JS, so it needs a model of its own where the
  server path (cookies and KV, as today) and the IndexedDB path are easy to swap
  behind one shape, JS adding the local copy on top. The server stays the source
  of truth, since the browser can evict IndexedDB at any time, and reading it
  may be too slow per move, so the copy might load into memory on page load.

- **A solve says what it did.** Easy's one star reads like a participation
  trophy. Kasper is tempted to drop stars on easy, its celebration stating plain
  facts, and to explore facts about the solve itself instead, shown as icons
  with a short legend below each (a blocker icon over "3 blockers"), not as text
  explainers. A mid-move block, where a blocker stops a piece partway, his
  favourite kind of puzzle moment, could be one. Facts, not points or badges.
  Needs an idea pass and a sketch. Exploring, not agreed.

## Login

- **Logging in on a second device should bring that device's solves along.**
  Today the account keeps the first device's history and later devices'
  anonymous solves are left behind. Merge them when the device was anonymous at
  login. Specced on `feat/login-merge-history`.

## Workflow

- **Every PR arrives scored and reviewed, with one command.** A Skub-specific
  take on Claude Code's `/ship`: commit, add the layer to the stack, run the
  risk scorer ([rule 13](docs/cloudflare-move/rules.md)) and the reviewer, fix
  what they find, push, and watch CI until it's green. Over budget, it stops and
  asks to split.

- **An author can use the dev-only tools in production after logging in.** The
  authoring flows (browse, review, edit, promote) only exist under `astro dev`
  today, writing files on the host through a dev-only bridge. Gate them behind a
  login with an author role instead (simple RBAC: one role, nothing finer).
  Writes (imports, edits, ratings) commit the files to a long-lived `candidates`
  branch via the GitHub API, which Kasper merges from time to time.

## Puzzles

- **Short puzzles get a hard level.** Walk a 7–8 move puzzle's board back,
  moving as few pieces as possible, until the solver confirms 9+ moves, and
  store it as the puzzle's hard start. Released puzzles keep their authored
  board as medium; old links already redirect
  (`docs/cloudflare-move/levels.md`). Boards the walk can't do go to Kasper.
- **Easy and medium are puzzles of their own.** Today a lower level starts
  partway along the hard solution, so playing easy, then medium, then hard hands
  you the hard one's ending. Instead, find each lower level its own starting
  position on the same walls, one the solver confirms sits in the level's band
  and whose solution isn't a tail of the level above. Computed, not hand-made,
  with the same tooling as the hard walk above; a level the search can't find
  keeps its prefix start. The ladder runs on solver facts (band,
  optimal-solution count, tempting near-misses), not the rater's composite,
  which mixes difficulty and interest; interest stays Kasper's pick, building on
  the candidates' manual rating.

- **A puzzle can have a double target.** An old idea brought back: a second
  target, either a checkpoint the piece must pass through before it can finish,
  or an optional extra target that earns something more. Under "A solve says
  what it did" it could have an icon of its own. Touches the solver (its state
  includes whether the checkpoint was visited), the editor, the puzzle format
  and levels (starts cut from an optimal solution still work; one cut after the
  checkpoint begins with it visited). Exploring, not agreed.

## Login

- **A login can only be finished in the browser that started it.** Today any
  browser holding a valid `state` can complete the callback (login CSRF); bind
  the state to the browser that began it.
