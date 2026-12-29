import { DialogActions } from "@/components/dialog-actions.tsx";
import { Dialog } from "@/components/dialog.tsx";
import { Icon } from "@/components/icon.tsx";
import { ArrowRight } from "@/components/icons/arrow-right.ts";
import { SolveMarks } from "@/components/solve-marks.tsx";
import { SolvedDismiss } from "@/components/solved-dismiss.tsx";
import type { Level } from "@/game/levels.ts";
import type { Move, Puzzle } from "@/game/types.ts";
import { getCelebrationCloseHref } from "@/game/url.ts";

type Props = {
  href: string;
  puzzle: Pick<Puzzle, "minMoves">;
  moves: Move[];
  level: Level | null;
  flash: boolean;
  /** A puzzle on the device to go on to, when there is one. */
  nextSlug?: string;
};

/** A solve kept on the device: its stars show, pioneer waits for the server. */
export function OfflineSolveDialog(props: Props) {
  const { href, puzzle, nextSlug } = props;
  return (
    <Dialog closeHref={getCelebrationCloseHref(href)}>
      <div className="flex flex-col gap-fl-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-fl-2 font-semibold text-text-1">Solved!</h2>

          <SolveMarks puzzle={puzzle} solve={props} />
        </div>

        <p className="text-3 text-text-2 text-balance" role="status">
          Saved on this device until it can be sent.
        </p>
      </div>

      <DialogActions dismiss={<SolvedDismiss href={href} />}>
        {nextSlug && (
          <a href={`/puzzles/${nextSlug}`} className="btn">
            Next puzzle <Icon icon={ArrowRight} />
          </a>
        )}
      </DialogActions>
    </Dialog>
  );
}
