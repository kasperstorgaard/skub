# Levels: easy, medium or hard

The plan for replacing Flash and the skill level in `web/`. Each stacked PR
below gets its own `spec.md` when it's picked up; this doc is the agreed whole.

A product change for `web/` only; the Deno app keeps Flash and skill until the
switch. It lands **after the port's flows are done** (rollout step 4) and before
the switch. Flash and the skill level are ported as they are first, then
replaced here. This deliberately breaks decision 58 ("flows stay as they are
during the port"), recorded as decision 67.

## The problem

Flash is an escape hatch you find once you're stuck: a shorter version of the
puzzle, offered by a nudge. The auto-detected skill level (`assessSkillLevel`)
and the authored `difficulty` label decide "Play next" and are hard to reason
about; some "hard" puzzles are easy. Kasper wants difficulty to be an honest
choice made up front: three levels defined by moves, picked before playing, and
a hard mode for players who always want the hardest.

## The levels

A level is how many moves are left to solve:

| Level  | Moves left |
| ------ | ---------- |
| Hard   | 9 or more  |
| Medium | 7–8        |
| Easy   | 5–6        |

- **The authored board sits at the level its `minMoves` falls in** (6 or fewer
  counts as easy). A puzzle offers that level and every level below it.
- **Lower levels start further along an optimal solution,** as Flash does: easy
  leaves 6 moves, medium leaves 7 from a 9-move puzzle and 8 from 10 or more
  (`min(8, minMoves − 2)`). A suffix of an optimal solution is itself optimal,
  so these starts never hide a shortcut.
- **A puzzle below 9 moves has no hard level** until it gets a walked-back hard
  start (see Non-goals: backward walking is its own project). New dailies are
  authored at 9+ moves, so every new daily has all three levels; a puzzle capped
  at medium is mostly an archive case.
- **Every level earns 1–3 stars** (solve, perfect, first), as a puzzle does
  today. A solve's `moves` for scoring are the moves played after the level's
  start.
- **Every puzzle has levels,** dailies and archive alike. The tutorial and the
  onboarding puzzles skip the picker and play as authored.

## Decisions

### Starts live in front matter

Like `flashStart`: `mediumStart` and `easyStart` hold the start moves, generated
at promote (web's ported authoring tool), hand-editable, and pickable on the
candidate page. Deno's parser ignores the new keys and keeps reading
`flashStart`, which stays until cleanup. A backfill script adds missing starts
to the corpus; it is additive and idempotent, so it can be rerun after any batch
promoted through the Deno tool. A build check states that every released puzzle
has exactly the starts its `minMoves` calls for.

### The level is in the URL

- **`?level=hard|medium|easy` is the board,** always explicit on a board URL,
  and replaces `?variant=flash`. A solve is scored at the level in its URL, and
  the og-image draws the board at that level.
- **Old Flash links:** a puzzle URL with `?variant=flash` 303s to the level its
  Flash solves map to (see History), dropping its moves since the boards differ.
  The solutions page's old Flash tab link 303s to the tab its Flash solves map
  to; Flash replays keep `?variant=flash`.
- **A URL with moves and no level is an old link:** its moves are on the
  authored board, so it 303s to the authored board's level with the moves kept.
  Old shared links and replays keep working even after a puzzle gains a hard
  start in front of the authored board.
- **The bare URL** (no level, no moves) shows the picker, or goes to the top
  level in hard mode. There is no lock and no way to change level while playing:
  the picker up front is the one place difficulty is chosen
  ([decision 71](decisions.md#71-the-picker-is-the-only-level-choice)). A player
  who wants another level opens the puzzle again.
  [A rolling level](#a-rolling-level) replaces this with a button on the puzzle
  page ([decision 76](decisions.md#76-the-level-is-a-rolling-preference)).

### Picking a level

How this was first built; [A rolling level](#a-rolling-level) changes when the
picker shows, where it is opened from and which levels it offers.

- **The picker is a page sub-state** (decision 59), derived on the bare URL
  (`search === ""`) of a puzzle with two or more levels, when hard mode is off.
  It only shows with no moves in the URL, so it never competes with the
  celebration or the name form; an explicit param (`?hint=1`) wins over it. The
  tutorial and the onboarding puzzles skip it and play as authored.
- **The pick is a form POST** (`name="level"`) to `/puzzles/[slug]`, which 303s
  to `?level=<pick>`. It works without JS and writes nothing unless it turns
  hard mode on
  ([decision 72](decisions.md#72-hard-mode-is-set-from-the-picker-and-the-profile)).
  Offline, web/'s service worker will have to handle the POST.
- **A small dialog, styled like the rating dialog:** a title, one row of
  segments (Easy, Medium, Hard, in the rating's teal, violet and orange), one
  line of explainer below that follows the selection, and Play. The segments are
  radios in one form; CSS shows the checked level's line, so it works without
  JS. All three levels always show; one the puzzle lacks is disabled and dimmed.
  The highest level on offer is preselected.
- **The explainer says what the level is, never its move count,** by its place
  among the levels on offer: the top one is the full puzzle, the next a little
  shorter, the one below a quick one. Wording is a placeholder, tuned in the PR
  ("The full puzzle.", "A little shorter.", "A quick one."). No grading, no "the
  puzzle you always played".
- **Minimal UI:** the toolbar's Flash switch goes with Flash (item 12) and
  leaves no level control in the toolbar. The Flash dialog, the stuck-player
  nudge, and the `flash_on` and `flash_explained` cookies go too. A nudge toward
  an easier level can come back later if needed.
  [A rolling level](#a-rolling-level) brings a level button to the page
  (decision 76).

### Hard mode

Replaced by the remembered level: [A rolling level](#a-rolling-level).

- **The only lasting setting;** there is no permanent easy or medium. One
  contract for both PRs that touch it: `hardMode: boolean` in the signed profile
  cookie and the PlayerDO profile, so it follows a login. It is set in both
  places. A "Hard mode for every puzzle" checkbox sits in the picker's form,
  shown only while Hard is checked (CSS, so it works without JS) and ignored
  with a lower pick; a checked box with Hard picked writes it through the
  profile's write path, and any other pick writes nothing. The profile page
  switches it on or off (item 14).
- **Nobody starts in hard mode,** existing players included: everyone picks.
- **With hard mode on,** the bare URL 303s to `?level=hard`, or to the top level
  the puzzle has, so a bare URL never renders a board. The tutorial and
  onboarding puzzles play as authored.

### Stars and the high score per level

- Path claims and best stars are per puzzle per level in the store. A player
  sees one result per puzzle: the stars at the highest level they've solved it
  at ([decision 70](decisions.md#70-a-player-sees-the-highest-level-solved)).
  The progress cookie holds each puzzle's top level, its best moves played at it
  (after the level's start) and its stars, in the same two bytes per puzzle
  number: the score byte gains the level in two bits. A higher level replaces
  the result, the same level keeps the fewer moves and the better solution's
  stars, a lower one changes nothing. Listings show stars at that level.
- **Each level has its own high score,** weekly and all-time: a second row of
  links beside week/all time, `/highscore?level=easy|medium|hard`, defaulting to
  hard. Server-rendered, works without JS.
- **History is sorted by moves left,** never deleted (rule 12). A past full
  solve goes to the level of its authored board (a 7–8 move puzzle's solves land
  on medium). A past Flash solve goes by the moves left after its Flash start,
  clamped to easy or medium: never hard, and 4 left counts as easy. Its `flash`
  star becomes a solve at that level; other stars are kept as earned, never
  recomputed (design.md). Flash solves keep their Flash start for replay. Their
  board differs from their level's (a 10-move puzzle's Flash leaves 7, its
  medium leaves 8), so they stay out of path claims and board-grouped solutions,
  and show only in the player's own solutions.
- Solutions get level tabs (`?level=`), replacing `?tab=flash`. The bare URL
  shows the highest level the viewer has solved, counting Flash solves at their
  mapped level, else the puzzle's top one. A player's own Flash solves are
  listed apart, on the tab their Flash board maps to.
- The hint stays one per puzzle across levels; hint code is untouched.

### Skill and the difficulty label are retired

"Play next" and the home card: tutorial if unsolved, then the next unsolved
onboarding puzzle, then a random unplayed released puzzle of any length (the
picker handles difficulty). The `loke` endgame reads "everything perfected" as a
perfect at each puzzle's authored level. `assessSkillLevel`, the skill field on
the player, PlayerDO and import, and every use of the front-matter `difficulty`
label in `web/` go. The files keep `difficulty` until cleanup, since Deno reads
it. Amends decision 26.

## Stack (bottom first)

Rule 13 estimates; each PR runs the risk-score skill when it opens and splits if
it scores over 8. Each PR updates parity.md (Flash rows become "replaced by
levels"; every assertion that differs from the Deno suite is a deliberate test
difference), and design.md and rollout.md where it changes what they say.

1. **A puzzle knows its levels.** `game/levels.ts`: levels from `minMoves`,
   start lengths, start generation. The parser reads `mediumStart` and
   `easyStart`. About 4.
2. **Promote writes the starts.** The authoring tool generates them. About 4.
3. **Authoring shows and edits a puzzle's levels.** On the candidate page
   (`/candidates/[slug]`, dev-only, from authoring flow 8), a level switcher
   shows each level's start board. Editing a start means choosing which optimal
   solution it is cut from, when there are several, and stepping through to
   preview. It's always a prefix of an optimal solution, so no solver check is
   needed. The choice saves `mediumStart`/`easyStart` to the candidate's front
   matter, and promote keeps it. It needs the candidate page from flow 8. About
   4–8. **Deferred by Kasper:** not built for now; promote's generated starts
   and the backfill cover every puzzle.
4. **Every puzzle has its starts.** The backfill script, its output on the
   corpus, and the build check. About 4.
5. **Stars per level.** `game/score.ts`: scoring and rank take a level; the
   `flash` kind is kept only to read history. About 4. Landed in #462.
6. **A solve is stored at its level.** The `level` column, per-level path claims
   and best stars; old Flash rows stay out of path claims. It passes post-start
   moves with the URL's level to scoring, and keys path claims by (level,
   post-start path). About 8.

   **Then: a player's solves keep their level.** The PlayerDO `solve` table gets
   a nullable `level`, carried by the delivery; Flash and old rows stay null,
   and item 7 reads null as the authored level. About 8.

7. **Progress at the top level.** The progress cookie holds each puzzle's
   highest level solved, with its moves and stars there; the rebuild from the
   store and `getProgress` follow. About 4–8.
8. **History lands on a level.** Lands with the KV import (rollout step 6),
   which doesn't exist yet, so it waits for it. The full-solve case is already
   covered: a null level reads as the authored level. What's left is mapping
   Flash solves by moves left, with a pure mapper in `game/levels.ts` that the
   import calls. About 4. The import also writes the per-level all-time rows
   (`level_best` and `total` in the HighscoreDO), and sets `tutorialDone` for a
   player who had a skill level; solves cover the rest by themselves.
9. **A puzzle plays at a level.** `?level=` replaces `?variant=flash` across the
   puzzle page, the solve descriptor and queued solve, the celebration and name
   dialogs, and the e2e helpers. From here until PR 12, the Flash switch lands
   on the level its Flash solves map to. Too big for one PR (16), so three
   parts, each its own goal:

   - **A level board plays.** `?level=` starts the board after the level's start
     and survives moves, undo, hints and the forms. A solve there is checked but
     not recorded until the next part. About 8.
   - **Then: a solve is stored at its level.** The solve descriptor, queued
     solve and page POST pass post-start moves and the URL's level to scoring,
     the PuzzleDO and the cookie; every board shows the top level's result from
     the cookie, with the save offered on any other level and, at the top level,
     while the result lacks the star (JS and no-JS store the same), until
     `?saved=1` on the landing says it is saved, and only authored-level solves
     feed the skill assessment. Landed in this part. About 8.
   - **Then: the Flash switch lands on a level.** The pure moves-left to level
     mapping in `game/levels.ts` (clamped to easy or medium, 4 left counting as
     easy), its first caller, and `?variant=flash` gives way to `?level=`: the
     switch, dialog and remembered mode (`flash_on`) land on the mapped level
     (removed by item 12), offered only where the puzzle has that level's start.
     Landed in this part. About 4.

   **Then: a board URL always names its level,** the authored one included, so
   only links from before levels lack it. Landed.

10. **Old links land on a level.** Puzzle URLs with moves and no level, or with
    `?variant=flash`, 303 to their level; the og-image draws the URL's level.
    web/ never had `?tab=flash`: its Flash tab moves with item 15. Landed.
    About 4.
11. **Pick a level before playing.** The picker sub-state on a bare URL, its
    dialog and Play going to `?level=` (a form POST since
    [decision 72](decisions.md#72-hard-mode-is-set-from-the-picker-and-the-profile)).
    No lock and no toolbar control
    ([decision 71](decisions.md#71-the-picker-is-the-only-level-choice)).
    About 8.
12. **Flash is gone.** The Flash dialog, nudge, switch,
    `POST
    /puzzles/[slug]/flash`, `flash_on` and `flash_explained`, and
    their e2e. Mostly deletion. It leaves no level control in the toolbar: a
    player changes level by opening the puzzle again (until
    [A rolling level](#a-rolling-level), decision 76). Landed. `?variant=flash`,
    stored Flash solves and the Flash star stay; the Flash-to-level mapping
    (`getFlashLevel`, `getOfferedFlashLevel`) went with its only caller, so
    items 8 and 10 bring the mapper back: the import maps past Flash solves, and
    10 redirects `?variant=flash` to its level. About 4.
13. **Hard mode from the picker.** The control, the profile cookie and PlayerDO
    field, and skipping the picker. Landed. About 8.
14. **Hard mode on the profile page.** The switch. Landed. About 4.
15. **Solutions by level.** Level tabs replace the Flash tab. Landed. About 4.
16. **High score totals per level.** The store side, weekly and all-time. About
    4–8. Landed: on both boards a solve stored without a level counts at the
    authored one and a Flash solve at its mapped one, and `/highscore` shows the
    hard board until item 17.
17. **A high score per level.** The level row on `/highscore`. About 4. Landed:
    hard by default, level links keep the period and period links keep an asked
    level.
18. **Play next without skill.** `pickRecommendedSlug` by onboarding solved, and
    the endgame per authored level. About 8. Landed: the tutorial counts as done
    once the player has a skill level, since its solve isn't stored.
19. **Skill and difficulty retired.** Skill off the player and PlayerDO; the
    `difficulty` label is only written, to the files and manifest Deno reads.
    The tutorial counts as done when the stored `tutorialDone` says so (tutorial
    solve or "I'm ready") or any released puzzle is solved, read from the
    progress cookie; regular solves don't write the flag. About 8. Landed.

## Non-goals

- **Hand-made boards per level.** Levels on the same walls with other pieces or
  destinations would let a level reflect real difficulty, but Kasper won't
  author three boards a day, and no generator yet makes one without review.
  Every lower level is a prefix start: automatic, and guaranteed optimal.
  Computed starts of their own are a later idea (TODO.md, Puzzles).
- Any change to the Deno app. It keeps Flash and skill until the switch.
- **Backward walking:** giving a short puzzle a hard start by walking its board
  back until the solver confirms 9+ moves, moving as few pieces as possible,
  with a human for the ones it can't do. Its own project (TODO.md); this stack
  makes room for it with explicit level URLs and old-link redirects.
- **Measured difficulty.** Difficulty isn't length: a 10-move puzzle can be easy
  and an 8-move one hard. Levels are move bands because moves are what the
  solver can guarantee, and the picker only claims length. Grading levels by a
  difficulty score waits for the scoring revamp (TODO.md, Scoring).
- A nudge toward an easier level and level analytics (step 6). An in-play level
  switch was one too, until [A rolling level](#a-rolling-level) (decision 76).
- **Showing the level played** on a solved puzzle's card. No design worked yet;
  it waits in TODO.md with the header redesign. The board was here too, until
  [A rolling level](#a-rolling-level) (decision 76) planned its level button.
  Item 19 drops the `difficulty` label with nothing in its place.
- Recomputing past stars.

## A rolling level

A change on top of the stack above, agreed with Kasper (2026-12-25) and recorded
as [decision 76](decisions.md#76-the-level-is-a-rolling-preference). The level
stops being asked per puzzle: it is remembered, shown on the puzzle page and
changed from there.

### Behaviour

1. **The remembered level is what the player intends to play,** the one they
   last picked. Only a pick changes it: opening a `?level=` link, an old link or
   a puzzle that lacks the level doesn't.
2. **The next puzzle opens at it.** A bare puzzle URL 303s to `?level=`. A
   puzzle that lacks the level opens at the board it equals.
3. **The picker pops up by itself only the first time,** while no level is
   remembered.
4. **A button on the puzzle page names the player's level** and opens the
   picker. This is the only other way the picker shows, and it works without JS.
5. **The picker always offers all three levels.** None is disabled. Where two
   are the same board on a puzzle (under 9 moves, hard is the full board, as
   medium is on a 7–8 move one), a quiet hint in the picker says they're equal;
   with one level, all three are. It is never a warning or a correction.
6. **The chosen level is what's named,** on the button and in the picker: a
   player who picks hard reads "Hard", even when that board equals medium that
   day. Whoever wants to think it's hard may. The pick plays the board it equals
   and the solve is stored at that board's level, so scoring and the high score
   don't change: that board is the puzzle's top one, which already earns full
   stars. Only older puzzles are affected: new dailies aim at 9+ moves, so they
   have all three levels. So a "Hard" pick on such a puzzle shows under Medium
   in the solutions tabs and high score, with no merged "Hard · Medium" display:
   players rarely notice the two are equal on a day.
7. **Hard mode is gone.** Remembering hard does what it did. The checkbox in the
   picker, the switch on the profile page and the stored field go. No migration
   is needed: `web/` isn't live, so no real player has hard mode on, and the
   import doesn't carry it.

The URL still names the board's level, and the tutorial and the onboarding
puzzles still play as authored. Stars and scoring are untouched.

### Stack (bottom first)

Rule 13 estimates; each PR runs the risk-score skill when it opens and splits by
goal if it scores over 8. Each updates design.md and parity.md where it changes
what they say. The button comes first, so a remembered level never lands without
a way to change it.

1. **A player changes level from the board.** The button, the picker opened from
   it as a page sub-state (decision 59) with all three levels offered, and the
   new level's board. Nothing is remembered yet: the pick's POST only 303s to
   `?level=`, and the button names the board's level. About 4–8. Needs open
   questions 2, 3, 5 and 6.
2. **The next puzzle opens at your level.** A pick is remembered, a bare URL
   goes to it, the button and picker name it, and the picker pops up only when
   nothing is remembered. Until item 3, hard mode still wins: a player with it
   on opens at hard whatever they last picked. Accepted, as no real player has
   it. About 8. Needs open questions 1 and 7.
3. **Hard mode is gone.** The checkbox, the profile switch and the field, with
   no migration. About 8.

### Open questions

Not yet confirmed by Kasper. Each names the one stack item that needs it, order
aside.

1. **Where is the level remembered** (item 2)? Proposed: the profile cookie and
   PlayerDO, so it follows a logged-in player, as late as the resync allows
   ([decision 73](decisions.md#73-a-logged-in-device-resyncs-every-30-minutes)).
2. **What does changing level mid-puzzle do** (item 1)? Proposed: the new
   level's board starts fresh, and with moves on the board it asks first.
   Without JS the pick is a form POST that 303s to `?level=`.
3. **What do the button and equal levels look like** (item 1)? Proposed: both
   wait for one sketch. The button sits in the header and score badge spot,
   where earlier level labels failed (TODO.md, "The board and the cards show the
   level played"), and would finish that item. The same sketch settles the hint
   for equal levels. The button only covers the board: whether the cards still
   need a label is open with it.
4. **Where does this go in the order?** Proposed: before the switch, before or
   after the [stars stack](https://github.com/kasperstorgaard/skub/pull/522),
   whichever is ready. Neither needs the other.
5. **Does the button show after a solve** (item 1)? Already set: Play again
   keeps its level and offers no picker (decision 71), and Play next goes to a
   bare URL, so from item 2 it opens at the remembered level. Open: whether the
   button stays over a solved board, where it would offer the climb that
   decision 71 keeps out of the celebration. No default yet.
6. **What do the tutorial and onboarding puzzles show** (item 1)? They play as
   authored. Proposed: no button, as there is nothing to pick.
7. **What about a link opened at another level, and the first pick** (item 2)?
   What the button names when a `?level=` link differs from the remembered
   level, and which level is preselected while nothing is remembered. No default
   yet.

### Non-goals

- Changes to scoring, stars or the high score.
- Guessing a level from how the player plays.
- Any change to the Deno app.
