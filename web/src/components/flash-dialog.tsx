import { DialogActions } from "@/components/dialog-actions.tsx";
import { Dialog } from "@/components/dialog.tsx";
import { DISMISS } from "@/components/dismiss.ts";
import { Icon } from "@/components/icon.tsx";
import { LightningFill } from "@/components/icons/lightning-fill.ts";

type Props = {
  /** The Flash route the answers post to. */
  action: string;
  /** The board's query, so "Not now" lands back on it. */
  search: string;
  /** Flash is already on: the dialog explains it, with nothing to answer. */
  isOn: boolean;
  /** Where "Got it" goes: the board without the dialog. */
  closeHref: string;
};

/** Explains Flash: accepting turns it on, and it explains again while it's on. */
export function FlashDialog({ action, search, isOn, closeHref }: Props) {
  return (
    <Dialog>
      <div className="flex flex-col gap-fl-2 text-text-2">
        <h2 className="text-fl-2 font-semibold text-text-1">Flash mode</h2>

        <p className="text-balance">
          Same board, shorter puzzle, fewer stars. (Stays on for this puzzle
          today)
        </p>
      </div>

      {isOn ? (
        <DialogActions>
          <a href={closeHref} className="btn">
            Got it
          </a>
        </DialogActions>
      ) : (
        <form method="post" action={action} className="w-full">
          <input type="hidden" name="flash" value="on" />
          <input type="hidden" name="search" value={search} />

          <DialogActions
            dismiss={
              <button
                type="submit"
                name="answer"
                value="not-now"
                className={DISMISS}
              >
                Not now
              </button>
            }
          >
            <button type="submit" className="btn">
              <Icon icon={LightningFill} />
              Try it
            </button>
          </DialogActions>
        </form>
      )}
    </Dialog>
  );
}
