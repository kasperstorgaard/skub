# Stars reward the harder levels

The plan for scoring across [levels](levels.md) in `web/`, built before the
switch. The Deno app is unchanged. Each stacked PR below gets its own `spec.md`
when it's picked up; this doc is the agreed whole, recorded as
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
- **Past stars stay as earned;** new solves use the new rule.
- **Each level keeps its own high score** ([levels.md](levels.md)).

**Pioneer** leaves the stars and gets its own icon.

- Earned only at the puzzle's top level, as 3 stars are, within 1 move of
  perfect.
- The first X players on a path earn it, X = max(1, weekly active players /
  100), so today it is still unique.
- Judged once, when the solve is stored, and never taken back.
- Worth 50 points on that level's weekly and all-time boards.
- The icon is Phosphor's `path`, redrawn as a stroke so it draws in:
  `stroke-dashoffset`, CSS only, after the stars land, and drawn at once under
  reduced motion.

## Stack (bottom first)

Rule 13 estimates; each PR runs the risk-score skill when it opens and splits if
it scores over 8. Each PR updates design.md and parity.md where it changes what
they say; an assertion that differs from the Deno suite is a deliberate test
difference.

1. **A puzzle shows your best stars.** A solve with more stars replaces the
   puzzle's stars whatever its level, one with fewer never does: progress
   cookie, its rebuild from the store, and the save offer. About 4.
2. **Pioneer takes a hard-earned path.** A new path earns it only at the
   puzzle's top level, within 1 move of perfect. It still shows as a star until
   item 3. About 4.
3. **Pioneer has its own mark.** The `path` icon beside the stars, no longer one
   of them, wherever a result shows. It survives a better-starred solve, and
   adds 50 points to that level's boards. A puzzle tops out at 2 stars until
   item 5. About 8.
4. **The pioneer mark draws itself.** The stroke version of the icon, drawn in
   after the celebration's stars land. About 4.
5. **Stars say how close you got.** The table above, stored with the solve and
   carried to the boards, the cookie and every place stars show. Stars already
   stored keep their count. About 8.
6. **Pioneer widens as the game grows.** Weekly active players are counted, and
   the first X players on a path earn pioneer. Until this lands X is 1, which is
   what the formula gives below 200 weekly players. About 8. Needs open
   question 1.

The KV import ([levels.md](levels.md), item 8) lands after this stack or with
it, and keeps past stars as earned (open question 6).

## Open questions

Not agreed. Each needs an answer before the item named.

1. **How are weekly active players counted, and where** (item 6)? What makes a
   player active (a visit, a solve), over which window (rolling 7 days, Monday
   to Sunday), and who holds the number. `web/` has no analytics yet (rollout
   step 6), and the claim is decided inside one PuzzleDO transaction, so the
   count has to reach it from outside. Is X rounded down or up?
2. **What is one pioneer** (item 3)? A player can find two paths on a puzzle: 50
   points once per puzzle and level, as stars count today, or once per path? And
   does a player's repeat on a path someone else opened count towards X only
   once?
3. **Where and how does pioneer show** (item 3): the celebration, puzzle cards,
   the archive calendar, the solutions list and replay, the high score rows, the
   profile and home stats? With X above 1, does a path on the solutions page
   mark every pioneer? Does it need a label beside the icon?
4. **What do the counts read now** (items 3 and 5)? High score rows and stats
   break a score into Solved, Perfect and Pioneer, and ties go to most pioneers,
   then most perfects. Is it still that, or a star count plus pioneers? Is a
   perfect on easy below the top (1 star) counted as a perfect?
5. **What does a result keep besides stars** (item 1)? Decision 70's cookie also
   holds the highest level solved and the moves there. Do those stay as they are
   while the stars take the best, or follow the solve that earned the stars? The
   save offer reads them: on which boards is a solve still offered for saving?
6. **Does the history import need anything** (levels.md, item 8)? Deno solves
   made before the switch, after this ships too, carry no new-rule stars: are
   they all "past", scored by the old rule? Does an old pioneer star stay a star
   only, or also show the pioneer icon and count as one?
7. **Do stored solves claim a path's pioneer places** (item 6)? When X grows,
   are players who took a path before counted among its first X, and can a path
   that was full open again for new players?

## Non-goals

- Recomputing past stars, or awarding pioneer to past solves.
- Any change to the Deno app.
- Showing the level played (levels.md, Non-goals).
