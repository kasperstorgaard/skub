import { DialogActions } from "@/components/dialog-actions.tsx";
import { Dialog } from "@/components/dialog.tsx";
import { DISMISS } from "@/components/dismiss.ts";
import { SolveMarks } from "@/components/solve-marks.tsx";
import type { Level } from "@/game/levels.ts";
import type { Move, Puzzle } from "@/game/types.ts";
import { variantQuery } from "@/game/url.ts";

export type NameSubmitEvent = SubmitEvent & { currentTarget: HTMLFormElement };

type Props = {
  puzzle: Pick<Puzzle, "minMoves">;
  slug: string;
  /** The solve's client-made id, minted when the form is rendered. */
  id: string;
  moves: Move[];
  /** Flash is on: the solve is posted with `?variant=flash`. */
  flash?: boolean;
  /** A lower level is on: the solve is posted with `?level=`. */
  level?: Level | null;
  /** Where "Not now" goes: the page's back link */
  backHref: string;
  /** Sends the form from the page itself; without it, a plain post. */
  onSubmit?: (event: NameSubmitEvent) => void;
  /** The last try failed. */
  hasFailed?: boolean;
};

export function NameDialog({
  puzzle,
  slug,
  id,
  moves,
  flash,
  level,
  backHref,
  onSubmit,
  hasFailed,
}: Props) {
  return (
    <Dialog>
      <div className="flex flex-col gap-fl-2 text-text-2">
        <SolvedTitle {...{ puzzle, moves, level, flash }} />

        <p>Pick a good name. Other players see it next to your solutions.</p>
      </div>

      <form
        id="solution"
        className="flex flex-col gap-fl-2"
        action={`/puzzles/${slug}${variantQuery({ flash, level })}`}
        method="post"
        onSubmit={onSubmit}
        // Answered in place only with a handler
        data-offline-ok={onSubmit && true}
      >
        <NameField hasFailed={hasFailed} />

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
          Save
        </button>
      </DialogActions>
    </Dialog>
  );
}

function SolvedTitle({
  puzzle,
  moves,
  level = null,
  flash = false,
}: Pick<Props, "puzzle" | "moves" | "level" | "flash">) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-fl-2 font-semibold text-text-1">Solved!</h2>

      <SolveMarks puzzle={puzzle} solve={{ moves, level, flash }} />
    </div>
  );
}

function NameField({ hasFailed }: Pick<Props, "hasFailed">) {
  return (
    <>
      <label className="flex flex-col">
        <span className="sr-only">Username</span>

        <input
          name="name"
          autocomplete="username"
          placeholder="fx. Jungleboi87"
          required
          className="border border-surface-4 p-2 bg-surface-2 text-2 rounded-1"
        />
      </label>

      {hasFailed && <p role="alert">Couldn't save it. Try again.</p>}
    </>
  );
}
