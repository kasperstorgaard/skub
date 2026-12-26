# Celebration dismiss row

The celebration always offers two ways out, "Close" and "Play again", whether or not the solve was perfect. Rate is no longer always there: it appears only when the server's rotation picks it as the action.

A click outside the dialog closes it and leaves the solved board. The celebration is derived from the solved board, so closing needs a param: `?closed=1`, an independent sub-state (decision 59) that turns the solved board back to plain play. Without JS the dialog is not modal, so a full-screen link behind it is the outside; with JS the modal's backdrop click navigates to the same URL. Reload stays closed; any move drops the param. While "Save solve" shows nothing closes it and the dismiss row is hidden, so an unrecorded solve is not lost by accident.

Non-goal: Escape stays ignored, as for every web dialog.
