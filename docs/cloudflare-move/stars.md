# Stars reward the harder levels

The plan for scoring across [levels](levels.md) in `web/`, built before the
switch, after the rolling-level stack
([#524](https://github.com/kasperstorgaard/skub/pull/524)). The KV import
(rollout step 6) lands after both (lead's call). The Deno app is unchanged. Each
stacked PR below gets its own `spec.md` when it's picked up; this doc is the
agreed whole, recorded as
[decision 74](decisions.md#74-stars-reward-the-harder-levels).

## The problem

Every level earns the same 1–3 stars (solve, perfect, pioneer), so an easy solve
scores like a hard one.

## The rules

**Stars** depend on how close the solve is to perfect, and on the level played
against the puzzle's top level (hard, or medium or easy when that's the hardest
it offers). Perfect is solving in the level's moves left.

| Level played      | 3 stars | 2 stars                | 1 star    |
| ----------------- | ------- | ---------------------- | --------- |
| The top level     | Perfect | Within 1–2 moves of it | Otherwise |
| Medium, below top | –       | Perfect                | Otherwise |
| Easy, below top   | –       | –                      | Always    |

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

  | Level played     | Stars | Pioneer | Most points |
  | ---------------- | ----- | ------- | ----------- |
  | The top level    | 3     | 1       | 200         |
  | Medium below top | 2     | 1       | 150         |
  | Easy below top   | 1     | 1       | 100         |

  A level's points are its best stars and its pioneer, from one solve or two. On
  equal points the higher level counts (lead's call).
- **The high score counts Stars and Pioneer,** in place of Solved, Perfect and
  Pioneer, from the levels that count, so a row adds up to its points. The
  profile and home stats follow the same rule (lead's call). Ties break on most
  pioneers, then most stars.

**Pioneer** leaves the stars and gets its own icon.

- Earned on every level, within 1 move of perfect, below the puzzle's top level
  too. Each level has its own paths, so hard's pioneer takes nothing from
  medium's or easy's.
- The first X players on a path earn it, by time. X is set by hand, starting at
  1, so it is still unique: a plain Cloudflare variable, never a secret or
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
- The icon is Phosphor's `path`, redrawn as a stroke so it draws in:
  `stroke-dashoffset`, CSS only, after the stars land, and drawn at once under
  reduced motion.

## Stack (bottom first)

Rule 13 estimates, counting code reach as well as pages
([decision 64](decisions.md#64-width-is-the-larger-of-runtime-reach-and-code-reach));
each PR runs the risk-score skill when it opens and splits by goal if it scores
over 8. Items 4 and 7 run over budget, which Kasper has approved. Each PR
updates design.md and parity.md where it changes what they say; an assertion
that differs from the Deno suite is a deliberate test difference. The PR that
lands last, item 8 as listed, deletes the TODO item.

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
4. **Pioneer has its own mark.** It is the `path` icon and no longer a star, old
   pioneer stars included, and a solve without it no longer drops it from the
   puzzle's result, nor from its own level's points: neither one with more stars
   nor one on equal stars with fewer moves. The high score, profile and home
   stats count Stars and Pioneer. The "Solved!" dialog's part is done (decision
   91). A puzzle tops out at 2 stars until item 7. About 16, possibly 32: the
   three stores, the cookie and the pages change, and splitting the storage from
   the mark would leave halves. Over budget, approved by Kasper.
5. **The pioneer mark draws itself.** The stroke version of the icon, drawn in
   after the celebration's stars land. About 4.
6. **Easy below the top is one star.** About 4.
7. **The top level gives three stars.** Perfect earns 3, within 1–2 moves 2,
   otherwise 1; stars already stored keep their count. It replaces what a star
   is in the score functions, the three stores, the cookie and the pages, and
   has no smaller goal that stands on its own. About 16, possibly 32. Over
   budget, approved by Kasper.
8. **Kasper widens pioneer by hand.** The first X players on a path earn it,
   with X read from the variable and passed into the PuzzleDO's claim, which
   today allows one per path. About 8.

The KV import ([levels.md](levels.md), item 8) maps old pioneer stars to the
icon.

## Non-goals

- Recomputing past stars.
- Any change to the Deno app.
- Showing the level played (levels.md, Non-goals).
- Counting weekly active players: X is set by hand.
