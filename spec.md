# Celebration dialog: Close, not reset

An imperfect solve's dismiss link used to read "Play it again" and wiped the board. It now reads "Close" and only closes the dialog, leaving the solved board in place.

Close is island state, not a `?dialog=` URL: the dialog is already JS-only (it opens after a JS timer), so no-JS needs nothing. Undoing across the solve clears the flag, so the next solve celebrates again. A reload re-celebrates, as before. Perfect solves keep the back link; Rate is unchanged.
