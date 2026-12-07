import { DialogActions } from "#/components/dialog-actions.tsx";
import { Dialog } from "#/components/dialog.tsx";
import { DISMISS } from "#/components/dismiss.ts";
import type { Move } from "#/game/types.ts";

type Props = {
  slug: string;
  /** The solve's client-made id, minted when the form is rendered. */
  id: string;
  /** The player's name, posted as is: the request carries everything. */
  name: string;
  moves: Move[];
  /** Flash is on: the solve is posted with `?flash=1`. */
  flash?: boolean;
  /** Where "Not now" goes: the page's back link */
  backHref: string;
};

export function SaveDialog({ slug, id, name, moves, flash, backHref }: Props) {
  return (
    <Dialog>
      <h2 className="text-fl-2 font-semibold text-text-1">Solved!</h2>

      <form
        id="solution"
        action={`/puzzles/${slug}${flash ? "?flash=1" : ""}`}
        method="post"
      >
        <input type="hidden" name="name" value={name} />
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="moves" value={JSON.stringify(moves)} />
      </form>

      <DialogActions
        dismiss={
          <a href={backHref} className={DISMISS}>
            Not now
          </a>
        }
      >
        <button form="solution" className="btn" type="submit">
          Save solve
        </button>
      </DialogActions>
    </Dialog>
  );
}
