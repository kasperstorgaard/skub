import { DialogActions } from "@/components/dialog-actions.tsx";
import { Dialog } from "@/components/dialog.tsx";
import { DISMISS } from "@/components/dismiss.ts";

/**
 * What can still be done without a connection. Inert until a script fills it
 * in: rendered by the server, so it adds no component to any page's JS.
 */
export function OfflineDialog() {
  return (
    <template id="offline-dialog">
      <Dialog
        aria-labelledby="offline-title"
        aria-describedby="offline-device offline-sending"
      >
        <div className="flex flex-col gap-fl-2 text-3 text-text-2 text-balance">
          <h2
            id="offline-title"
            className="text-fl-2 font-semibold text-text-1"
          >
            You're offline
          </h2>
          <p id="offline-device" />
          <p id="offline-sending" />
        </div>

        <DialogActions
          dismiss={
            <button type="button" className={DISMISS} data-dismiss>
              Close
            </button>
          }
        >
          <a href="/puzzles" className="btn" data-play>
            Play a puzzle
          </a>
        </DialogActions>
      </Dialog>
    </template>
  );
}
