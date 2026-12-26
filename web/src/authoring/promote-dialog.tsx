import { DialogActions } from "@/components/dialog-actions.tsx";
import { Dialog } from "@/components/dialog.tsx";
import { DISMISS } from "@/components/dismiss.ts";

type Props = {
  action: string;
  closeHref: string;
  name: string;
  error?: "empty" | "taken";
};

/** Picks the name a board ships under when it has none it can use. */
export function PromoteDialog({ action, closeHref, name, error }: Props) {
  return (
    <Dialog>
      <div className="flex flex-col gap-fl-2 text-text-2">
        <h2 className="text-fl-2 font-semibold text-text-1">Name the puzzle</h2>
        {error === "taken" && <p>{name} is already in use.</p>}
        {error === "empty" && <p>Use letters or numbers in the name.</p>}
      </div>

      <form
        id="promote"
        action={action}
        method="post"
        className="flex flex-col gap-1"
      >
        <label className="flex flex-col gap-1">
          <span className="text-text-2 text-1">Name</span>
          <input
            name="name"
            value={name}
            required
            className="border border-surface-4 p-2 bg-surface-2 text-2 rounded-1"
          />
        </label>
      </form>

      <DialogActions
        dismiss={
          <a href={closeHref} className={DISMISS}>
            Cancel
          </a>
        }
      >
        <button form="promote" type="submit" className="btn">
          Promote
        </button>
      </DialogActions>
    </Dialog>
  );
}
