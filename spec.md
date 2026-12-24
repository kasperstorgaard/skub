# Celebration dialog: Back, Play again, click away to close

The dismiss row always offers two quiet links: "Close" (dismisses the dialog, board stays) and "Play again" (resets the board). The always-there Rate link is gone: rating shows only when the server's rotation picks it for the main slot, so the `celebration` feedback source no longer exists.

Clicking the backdrop or pressing Escape closes the dialog and leaves the solved board in place. `Dialog` gets an `onDismiss` for both, so the celebration's local `closed` state can't drift from the native dialog. The dialog is already JS-only, so no-JS needs nothing. Undoing across the solve clears `closed`; a reload re-celebrates.
