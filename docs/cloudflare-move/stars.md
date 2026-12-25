# Stars reward the harder levels

The plan for scoring across [levels](levels.md) in `web/`. The Deno app is
unchanged. Each stacked PR below gets its own `spec.md` when it's picked up;
this doc is the agreed whole, recorded as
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
- The first X players on a path earn it. X is set by hand, starting at 1, so it
  is still unique: a plain Cloudflare variable, never a secret or hard-coded
  ([decision 69](decisions.md#69-deploy-config-lives-in-cloudflare-workers-builds-builds-previews)).
- Judged once, when the solve is stored, and never taken back.
- Worth 50 points on that level's weekly and all-time boards.
- The icon is Phosphor's `path`, redrawn as a stroke so it draws in:
  `stroke-dashoffset`, CSS only, after the stars land, and drawn at once under
  reduced motion.

## Stack (bottom first)

Rule 13 estimates, counting code reach as well as pages
([decision 64](decisions.md#64-width-is-the-larger-of-runtime-reach-and-code-reach));
each PR runs the risk-score skill when it opens and splits by goal if it scores
over 8. Items 3 and 6 are over budget and need Kasper's agreement first. Each PR
updates design.md and parity.md where it changes what they say; an assertion
that differs from the Deno suite is a deliberate test difference. The PR that
lands last, item 7 as listed, deletes the TODO item.

1. **A puzzle shows your best stars.** A solve with more stars replaces the
   puzzle's stars whatever its level, one with fewer never does: progress
   cookie, its rebuild from the store, and the save offer. About 8. Needs open
   question 4.
2. **Pioneer takes a hard-earned path.** A new path earns it only at the
   puzzle's top level, within 1 move of perfect. It still shows as a star until
   item 3. About 4.
3. **Pioneer has its own mark.** It is the `path` icon and no longer a star, and
   a better-starred solve without it no longer drops it, from the puzzle's
   result or the high score. A puzzle tops out at 2 stars until item 6. About
   16, possibly 32: the three stores, the cookie and the pages change, and
   splitting the storage from the mark would leave halves. Needs open questions
   1, 2, 3 and 5.
4. **The pioneer mark draws itself.** The stroke version of the icon, drawn in
   after the celebration's stars land. About 4.
5. **Easy below the top is one star.** About 4. Needs open question 3.
6. **The top level gives three stars.** Perfect earns 3, within 1–2 moves 2,
   otherwise 1; stars already stored keep their count. It replaces what a star
   is in the score functions, the three stores, the cookie and the pages, and
   has no smaller goal that stands on its own. About 16, possibly 32. Needs open
   question 3.
7. **Kasper widens pioneer by hand.** The first X players on a path earn it,
   with X read from the variable and passed into the PuzzleDO's claim, which
   today allows one per path. About 8. Needs open question 6.

## Open questions

Not agreed. Each needs an answer before the items that name it.

1. **What is one pioneer** (item 3)? A player can find two paths on a puzzle: 50
   points once per puzzle and level, as stars count today, or once per path? And
   does a player's repeat on a path someone else opened count towards X only
   once?
2. **Where and how does pioneer show** (item 3): the celebration, puzzle cards,
   the archive calendar, the solutions list and replay, the high score rows, the
   profile and home stats? Does it sit beside the stars? With X above 1, does a
   path on the solutions page mark every pioneer? Does it need a label?
3. **What do the counts read now** (items 3, 5 and 6)? High score rows and stats
   break a score into Solved, Perfect and Pioneer, and ties go to most pioneers,
   then most perfects. Is it still that, or a star count plus pioneers? Is a
   perfect on easy below the top (1 star) counted as a perfect?
4. **What does a result keep besides stars** (item 1)? Decision 70's cookie also
   holds the highest level solved and the moves there. Do those stay as they are
   while the stars take the best, or follow the solve that earned the stars? The
   save offer reads them: on which boards is a solve still offered for saving?
5. **What happens to pioneer already earned** (item 3, and the history import)?
   This covers solves `web/` has stored with `first`, including those from item
   2 on, and Deno solves the import brings in. Does such a solve keep its star,
   turn it into the mark, or count as both? Are Deno solves made after this
   ships still "past", scored by the old rule?
6. **Do stored solves fill a path's pioneer places** (item 7)? When X is raised,
   are players who took a path before counted among its first X, and can a path
   that was full open again for new players?
7. **Is this built before the switch?**
8. **Does the KV import** ([levels.md](levels.md), item 8) **land after this
   stack, or with it?**

## Non-goals

- Recomputing past stars.
- Any change to the Deno app.
- Showing the level played (levels.md, Non-goals).
- Counting weekly active players: X is set by hand.
