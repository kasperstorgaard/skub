Below `lg`, a page shorter than the screen gives its spare height to the footer, not to the main content.

**Cause:** the page grid's growing row (`1fr`) was the main content's, so main took the spare height. The footer only got height from a `max-md:min-h-[min(30dvh,20rem)]`, a floor that left 124 px of empty panel at 390×844 and made short pages scroll.

**Change (below `md`):**
- The footer's grid row is `minmax(auto, 25dvh)`: at least its content, up to 25 dvh when there is spare height. That puts main at 75 dvh or more on a short page, so the footer doesn't swallow a tall phone. (A `min-height` on main does nothing here: main is a subgrid and its rows ignore it.)
- The panel stretches to fill its row.
- Pages whose main spanned all rows (Home, profile, highscore, offline, error, candidates) keep that only from `md` to `lg`; below `md` they use main's own three rows. That also drops Home's extra 42 px row gap.
- The gap above the footer line is one step down below `lg`: 56 → 28 px (`gap-y-fl-5` → `fl-4`).

`md`–`lg` keeps its own layout apart from that gap; `lg` is unchanged.

**Non-goals:** the footer's padding and content are unchanged.
