# Pick a level: easy, medium or hard

A product change for `web/` only; the Deno app keeps Flash and skill until the
switch. It lands **after the port's flows are done** (rollout step 4) and before
the switch. Flash and the skill level are ported as they are first, then
replaced here. This deliberately breaks decision 58 ("flows stay as they are
during the port"), recorded as decision 67.

## The problem

Flash is an escape hatch you find once you're stuck: a shorter version of the
puzzle, offered by a nudge. The auto-detected skill level (`assessSkillLevel`)
decides "Play next" from a few solves and is hard to reason about. Kasper wants
difficulty to be an honest choice made up front: three levels, picked before
playing, and a hard mode that always plays the full puzzle.

## The levels

A level is how many moves are left to solve:

| Level  | Moves left           | Earns at most                |
| ------ | -------------------- | ---------------------------- |
| Hard   | 9 or more (authored) | solve, perfect, first (3)    |
| Medium | 7–8                  | solve, perfect (2)           |
| Easy   | 5–6                  | solve (1)                    |

- **The top level is the authored puzzle,** chosen by its `minMoves`: 9+ is
  hard, 7–8 medium, 6 or fewer easy. A puzzle offers its top level and every
  level below it. On a short week the daily tops out at medium; that is
  accepted, not worked around.
- **Lower levels start further along an optimal solution,** as Flash does:
  - easy leaves 6 moves (start = `minMoves − 6`);
  - medium leaves 7 from a 9-move puzzle and 8 from 10 or more (it leaves
    `min(8, minMoves − 2)`).
  - A suffix of an optimal solution is itself optimal, so a start never hides a
    shortcut and needs no second solve.
- **Every puzzle has levels,** dailies and archive alike. The tutorial and the
  onboarding puzzles skip the picker and play as authored.

## Decisions

### Starts live in front matter

Like `flashStart`: `mediumStart` and `easyStart` hold the start moves, generated
at promote (web's ported authoring tool) and hand-editable. A one-off script
backfills the corpus. Deno's parser ignores the new keys and keeps reading
`flashStart`, which stays until cleanup (rule 12; the Deno app still serves it).
A build check states that every released puzzle has exactly the starts its
`minMoves` calls for, so a puzzle promoted through the Deno tool can't ship
without them.

### The level is in the URL; a cookie stops going up

- **`?level=easy|medium` is the board** and replaces `?variant=flash`. The bare
  URL (or `?level=hard`, normalised away) is the top level. Rule 4 holds: a
  shared link says its level, and a solve is scored at the level in its URL.
- **A per-puzzle lock cookie** (path-scoped, 24 h, the lowest level picked)
  replaces `flash_on`. Once a level is picked, any URL for that puzzle at a
  higher level 303s down to the locked level, starting fresh. Going down is
  always allowed and lowers the lock. The server still never reads a cookie to
  decide what a URL _means_ (decision 28): the cookie only picks where the
  player is sent.

### Picking a level

- **The picker is a page sub-state** (decision 59). It shows on the bare URL
  when the player has no lock for this puzzle and hard mode is off, and opens
  from the toolbar via `?pick=1`. Each level is a form POST to
  `/puzzles/[slug]/level` that sets the lock and 303s to its `?level=`. Works
  without JS. Opened from the toolbar, it offers only the levels at or below the
  lock.
- **Hard mode is the only lasting setting.** There is no permanent easy or
  medium. Picking hard offers a checkbox-like "Hard mode" control in the same
  form; the profile page switches it on or off. It lives in the signed profile
  cookie and the PlayerDO profile, so it follows a login.
- **Nobody starts in hard mode,** existing players included: everyone picks for
  themselves. The picker states plainly that hard is the full puzzle, the one
  they have always played, not a new harder mode. For example, hard reads "The
  full puzzle · 10 moves", and each lower level gives its moves left. These are
  facts, not grades.
- **With hard mode on,** the picker is skipped: the bare URL is already the top
  level, so nothing redirects and no cookie is set on a GET. The player can
  still step down from the toolbar, which sets the lock as usual.
- **Minimal UI:** the toolbar's Flash switch becomes the level label linking to
  the picker. The Flash dialog, the stuck-player nudge, and the `flash_on` and
  `flash_explained` cookies go. A nudge toward an easier level can come back
  later if needed.

### Stars and the high score per level

- A solve's stars are capped by its level (table above). `first` comes only
  from hard, and path claims are per level.
- **Each level has its own high score,** weekly and all-time: a second row of
  links beside week/all time, `/highscore?level=easy|medium|hard`, defaulting to
  hard. Server-rendered, works without JS.
- Best stars are kept per puzzle per level, in the store and in the progress
  cookie. The encoding is decided in its PR with an eye on cookie size.
- **History is sorted by moves left,** never deleted (rule 12): a past full
  solve goes to its puzzle's top level, and a past Flash solve goes by the
  moves left after its Flash start (for example a 10-move puzzle with a 3-move
  Flash start leaves 7, so medium). Stars are kept as earned, never recomputed
  (design.md: a star is an event the player saw), so medium's all-time board
  may hold a few historical firsts. Flash solves keep their Flash start for
  replay.
- Solutions get level tabs (`?level=`), replacing `?tab=flash`.

### Skill level is retired

"Play next" and the home card: tutorial if unsolved, then the next unsolved
onboarding puzzle, then a random unplayed released puzzle of any length (the
picker handles difficulty), with the existing endgame (`loke`) kept.
`assessSkillLevel`, the skill field and the profile's skill go. Amends decision
26.

## Stack (bottom first)

Rule 13 estimates; each PR runs the risk-score skill when it opens.

1. **A puzzle knows its levels.** `game/levels.ts`: top level from `minMoves`,
   start lengths, start generation (from `game/flash.ts`'s solver call). The
   parser reads `mediumStart` and `easyStart`, promote writes them, and the
   build check. About 4–8.
2. **Every puzzle has its starts.** The backfill script's output on the corpus,
   data only. About 2.
3. **Stars follow the level.** `game/score.ts`: kinds capped by level, rank per
   level. About 4.
4. **A solve is stored at its level.** The `level` column, per-level path
   claims and best stars, the import's history mapping (moves left), and the
   progress cookie's per-level encoding. About 8.
5. **A puzzle plays at a level.** `?level=` replaces `?variant=flash` across
   the puzzle page, the solve descriptor, celebration and name dialogs, and the
   e2e helpers. About 8.
6. **Pick a level before playing.** The picker sub-state, `POST
   /puzzles/[slug]/level`, the lock cookie and the redirect down, and the
   toolbar label. About 8.
7. **Flash is gone.** The Flash dialog, nudge, switch, `POST
   /puzzles/[slug]/flash`, `flash_on` and `flash_explained`, and their e2e.
   Mostly deletion. About 4.
8. **Hard mode.** The checkbox-like control on the hard choice, the profile
   cookie and PlayerDO field, the profile page switch, and skipping the picker
   while it's on. About 8.
9. **Solutions by level.** Level tabs replace the Flash tab. About 4.
10. **A high score per level.** Per-level totals, weekly and all-time, and the
    level row on `/highscore`. About 8.
11. **Play next without skill.** `pickRecommendedSlug` by onboarding solved;
    skill removed from the player, the home card and the import. About 8.

Each PR updates parity.md: Flash rows become "replaced by levels", and every
assertion that differs from the Deno suite is a deliberate test difference.

## Non-goals

- Any change to the Deno app. It keeps Flash and skill until the switch.
- Re-authoring puzzles to fill hard on short weeks. That is Kasper's corpus
  work, not code.
- A nudge toward an easier level, level analytics (step 6), and anything
  shown during play beyond the level label.
- Recomputing past stars.
