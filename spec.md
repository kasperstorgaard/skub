Below `md`, a page shorter than the screen gives its spare height to the footer, up to a cap, so the rest of the page keeps at least about 80% of the screen. On a long page the footer is its natural height.

**Cause:** the page grid's growing row (`1fr`) was main's, so main took all spare height. The footer only got height from `max-md:min-h-[min(30dvh,20rem)]`, a floor that left empty panel under the content, made short pages scroll, and also applied on long pages.

**Change (below `md`):**
- The body's growing row is the footer's (`auto auto auto 1fr`).
- The panel sits at the bottom of that row with `min-height: min(100%, 20dvh)`: the percentage is its grid area, so on a short page it grows to the spare height but no more than 20 dvh (any spare beyond that shows above the footer line); on a long page the area is its natural height and nothing changes; a footer taller than the cap stays natural.
- The pages whose main spanned all rows (Home, profile, highscore, offline, error, candidates) keep that from `md` to `lg` only; below `md` they use main's own three rows. That also drops Home's extra 42 px row gap.
- The gap above the footer line is one step down below `lg`: 56 → 28 px (`gap-y-fl-5` → `fl-4`).

`md`–`lg` changes only by that gap; `lg` is unchanged.

**Why 20 dvh:** Home with stats leaves 28 px (360×740) and 37 px (390×844) under the last footer row without scrolling; 25 dvh gave 79 px at 390×844.

**Non-goals:** the footer's own padding and content; the tutorial's 4 px overflow at 360×740 (its content).
