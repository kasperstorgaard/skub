# A puzzle's board grows into its page

## Problem

A puzzle card and the page it leads to show the same board, but the step between
them is a hard cut.

## Approach

Native CSS cross-document view transitions, no router and no script. The card's
board and the page's board share a `view-transition-name` per puzzle, and only
that board moves; the rest of the page swaps at once.

The board only grows in. A board arriving on a card never moves, so going back
is an instant swap. The puzzle page's board also drops its name once it has
landed, so picking a level from the picker moves nothing.

Each page opts in itself. Home and the puzzle list always do. The puzzle page
does only on its untouched board, including under the level picker a card leads
to: the board lands first, then the picker shows. Without JS every move is a
navigation from the page to itself, and none of those may animate. Reduced motion turns it off, and
unsupported browsers navigate as before.

## Non-goals

Transitions for moves or dialogs, custom timing, more detail in the thumbnail.
