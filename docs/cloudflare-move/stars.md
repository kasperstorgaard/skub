# Stars reward the harder levels

The plan for scoring across [levels](levels.md) in `web/`, built before the
switch, after the rolling-level stack
([#524](https://github.com/kasperstorgaard/skub/pull/524)). The KV import
(rollout step 6) lands after both (lead's call). The Deno app is unchanged. Each
stacked PR below gets its own `spec.md` when it's picked up; this doc is the
agreed whole, recorded as
[decision 74](decisions.md#74-stars-reward-the-harder-levels).

"Pathfinder" is the player-facing name for what the code and stores call
pioneer.

## The problem

Every level earns the same 1–3 stars (solve, perfect, pioneer), so an easy solve
scores like a hard one.

## The rules

**Stars** depend on how close the solve is to perfect, and on the level played
against the puzzle's top level (hard, or medium or easy when that's the hardest
it offers). Perfect is solving in the level's moves left.

| Level played            | 3 stars | 2 stars                | 1 star    |
| ----------------------- | ------- | ---------------------- | --------- |
| The top level           | Perfect | Within 1–2 moves of it | Otherwise |
| One level below the top | –       | Perfect                | Otherwise |
| Two levels below        | –       | –                      | Always    |

- **A puzzle's best stars count,** whatever level earned them: a 1-star hard
  never replaces a 2-star medium.
- **The result shows the moves of the solve that earned the stars.** On equal
  stars it shows the one with fewer moves, as decision 70 did (lead's call).
- **Without JS the save is offered on any solve not known to be recorded**
  (`?saved=1` says it is), not only when it beats the puzzle's stars. That
  matches JS posting every solve and the server deciding, so both store the
  same, as rule 2 asks (lead's call).
- **Past stars stay as earned,** except pioneer (below); new solves use the new
  rule.
- **One high score for everyone,** weekly and all-time, whatever level they play
  ([decision 89](decisions.md#89-one-high-score-for-every-level)). A star and a
  pioneer are worth 50 points each. A puzzle counts once per player, at the
  level that gives them the most points: levels never add up.

  | Level played            | Stars | Pioneer | Most points |
  | ----------------------- | ----- | ------- | ----------- |
  | The top level           | 3     | 1       | 200         |
  | One level below the top | 2     | 1       | 150         |
  | Two levels below        | 1     | 1       | 100         |

  A level's points are its best stars and its pioneer, from one solve or two. On
  equal points the higher level counts (lead's call).

- **The high score counts Stars and Pathfinder,** in place of Solved, Perfect
  and Pioneer, from the levels that count, so a row adds up to its points. The
  profile and home stats add up the cards instead: each puzzle's best stars, and
  the puzzles you're a pioneer on, labelled "Discoveries". They can differ from
  your high score row, where a puzzle's best stars and its pioneer come from two
  levels and one level counts (lead's call: the progress cookie holds no stars
  per level). Ties break on most pioneers, then most stars.

**Pioneer** (shown as "Pathfinder") leaves the stars and gets its own icon.

- Earned on every level, within 1 move of perfect, below the puzzle's top level
  too. Each level has its own paths, so hard's pioneer takes nothing from
  medium's or easy's.
- The first X players on a path in each region earn it, by time
  ([decision 98](decisions.md#98-pathfinder-is-raced-once-per-region)). X is set
  by hand, starting at 1: a plain Cloudflare variable, never a secret or
  hard-coded
  ([decision 69](decisions.md#69-deploy-config-lives-in-cloudflare-workers-builds-builds-previews)).
- Judged once, when the solve is stored, and never taken back.
- Raising X counts the players already on a path among its first X, so a full
  path can reopen. It never takes a pioneer away.
- Worth 50 of its level's points, however many paths, so it reaches the high
  score when that level is the one that counts. A player's repeat on a path
  counts once towards X.
- Marks the puzzle whichever level earned it, even when another level has the
  better stars.
- Shows in the celebration, the solutions list (every pioneered path marked),
  the high score rows and the puzzle cards (archive, calendar, home).
- "Solved!" shows the stars of the solve just made, with pioneer as its own icon
  beside them, never counted among them. Cards, the board button and the profile
  show the best
  ([decision 91](decisions.md#91-solved-shows-the-solve-just-made)).
- Pioneer already earned becomes the icon instead of a star: `web/` solves
  stored with `first`, and Deno history through the import.
- The icon is a globe in strokes so it draws in
  ([decision 99](decisions.md#99-the-pathfinder-mark-is-a-globe-of-your-region)):
  the viewer's region on their own mark, the world on a count or another
  player's. `stroke-dashoffset`, CSS only, after the stars land, and drawn at
  once under reduced motion.

## Stack (bottom first)

Rule 13 estimates, counting code reach as well as pages
([decision 64](decisions.md#64-width-is-the-larger-of-runtime-reach-and-code-reach));
each PR runs the risk-score skill, by an agent that didn't write it, before it
opens, and splits by goal if it scores over 8. No item has leave to go over:
Kasper turned down #603 at 32 (2026-12-29). Every item has landed. Each PR
updates design.md and parity.md where it changes what they say; an assertion
that differs from the Deno suite is a deliberate test difference. The PR that
lands last, item 16 as listed, deletes the TODO item.

1. **One high score for every level.** `/highscore` has one list, weekly and
   all-time, and no level row; an old `?level=` link shows it. A puzzle counts
   once per player, at the level with the most points. The points per star stay
   as they are today until the items below. About 8.
2. **A puzzle shows your best stars.** A solve with more stars replaces the
   puzzle's stars and moves whatever its level, one with fewer never does:
   progress cookie and its rebuild from the store. Every solve is already
   posted, a repeat too
   ([#544](https://github.com/kasperstorgaard/skub/pull/544)), so a better or
   pioneer solve is never dropped. About 8.
3. **Pioneer takes a near-perfect path.** A new path earns it only within 1 move
   of perfect, on every level. It still shows as a star until item 4. About 4.
4. **Pioneer is its own mark on cards and solutions.** The `path` icon left of
   the stars instead of one of them, wherever `Stars` draws: the cards, the
   calendar, the solutions list and the replay, old pioneer stars included.
   "Solved!" already does this
   ([decision 91](decisions.md#91-solved-shows-the-solve-just-made)). What is
   stored stays as it is. A puzzle tops out at 2 stars until item 15. Amended by
   [decision 99](decisions.md#99-the-pathfinder-mark-is-a-globe-of-your-region).
5. **A puzzle keeps your pioneer.** Whichever comes first, a better solve
   without it or a pioneer solve that isn't better: the puzzle's result has the
   best stars and the pioneer. Stars are compared without it. The progress
   cookie, merging it, and its rebuild from the store, which brings back
   pioneers already dropped.
6. **The high score keeps your pioneer.** A level's points are its best stars
   and its pioneer, from one solve or two, weekly and all-time. All-time holds
   one solve per level, so it applies to solves from then on; nobody loses
   points (lead's call). Stars compare without pioneer, as in item 5.
7. **The high score counts Stars and Pathfinder.** In place of Solved, Perfect
   and Pioneer. Ties break on most pioneers, then most stars.
8. **The profile and home stats count Stars and Pathfinders.** Each puzzle's
   best stars, and the puzzles you're first on, never among the stars. Streak,
   Stars and Pathfinders; the seen-stats cookie holds three counts. Amended by
   [decision 99](decisions.md#99-the-pathfinder-mark-is-a-globe-of-your-region).
9. **The pioneer mark draws itself.** The stroke version of the icon, drawn in
   after the celebration's stars, which draw in right to left, and left of them.
   Amended by
   [decision 99](decisions.md#99-the-pathfinder-mark-is-a-globe-of-your-region).
10. **Easy below the top is one star.** Amended by item 17.
11. **Stars are a number in the code.** A solve's score is a number of stars and
    whether it is a pioneer, where today it is a list of kinds that can't say 3.
    The stores hold no Flash, so the score has no Flash marker
    ([95](decisions.md#95-flash-goes-entirely)). Two changes, in order: pioneer
    becomes a flag beside the stars, then the stars become a count. The stores
    and the cookie translate at their edges (`db/stars.ts`). Nothing visible
    changes. The likeliest to need another split, as every page that draws stars
    reads the score.
12. **The puzzle store counts stars.** A solve is stored with its number of
    stars beside its pioneer, where today it has a flag for solved and one for
    perfect. Stored solves keep their count. Nothing visible changes. The old
    columns stay, unread, until cleanup.
13. **The player store counts stars.** The same for a player's own solves.
14. **The high score store counts stars.** The same for each level's best.
15. **The top level gives three stars.** Perfect earns 3, within 1–2 moves 2,
    otherwise 1; stars already stored keep their count, and the Deno import
    still awards at most 2. The score function, the third star's bit in the
    progress cookie (older cookies parse as before) and the points maths (a star
    is 50, so 200 at most at the top level). Landed.
16. **Kasper widens pioneer by hand.** The first X players on a path in each
    region earn it, with X read from the variable and passed into the PuzzleDO's
    claim, which today allows one per path.
17. **A level below the top gives one star fewer.** The cap follows the distance
    from the puzzle's top level, not the level's name: on a medium-top puzzle,
    easy gives 2 for a perfect solve and 1 otherwise. The score function and its
    tests; stars already stored stay
    ([decision 96](decisions.md#96-a-level-below-the-top-gives-one-star-fewer)).
    Landed.

The KV import ([levels.md](levels.md), item 8) maps old pioneer stars to the
icon.

## Non-goals

- Recomputing past stars.
- Any change to the Deno app.
- Showing the level played (levels.md, Non-goals).
- Counting weekly active players: X is set by hand.
