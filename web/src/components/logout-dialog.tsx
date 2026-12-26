import { DialogActions } from "@/components/dialog-actions.tsx";
import { Dialog } from "@/components/dialog.tsx";
import { DISMISS } from "@/components/dismiss.ts";

/** Rendered closed; the profile page's script opens it when a solve can't be sent. */
export function LogoutDialog() {
  return (
    <Dialog open={false} id="logout-dialog" aria-labelledby="logout-heading">
      <div className="flex flex-col gap-fl-2">
        <h2 id="logout-heading" className="text-fl-2 font-semibold text-text-1">
          Not everything is sent yet
        </h2>
        <p className="text-3 text-text-2 text-balance" data-waiting />
        <p className="text-3 text-text-2 text-balance" role="status" />
      </div>

      <DialogActions
        dismiss={
          <form method="dialog">
            {/* Focus starts on the choice that deletes nothing */}
            <button type="submit" autofocus className={DISMISS}>
              Stay logged in
            </button>
          </form>
        }
      >
        <button type="button" className="btn" data-logout>
          Log out anyway
        </button>
      </DialogActions>
    </Dialog>
  );
}
