# Celebration Close

An imperfect solve's celebration dismissed with "Play it again", which wiped the board. It now reads "Close" and leaves the solved board.

Approach: the celebration is derived from the solved board, so closing needs a param. `?closed=1` is the smallest one: an independent sub-state (decision 59) that turns the solved board back to plain play. It is a server-rendered link, so it works without JS. Reload keeps it closed; undo or any move drops it (links rebuild the query), so a re-solve celebrates again; Back returns to the celebration.

Non-goal: the perfect branch and the Rate link are unchanged.
