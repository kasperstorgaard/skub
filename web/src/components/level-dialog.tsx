import { clsx } from "clsx/lite";

import { DialogActions } from "@/components/dialog-actions.tsx";
import { Dialog } from "@/components/dialog.tsx";
import { DISMISS } from "@/components/dismiss.ts";
import { SEGMENT_STYLES } from "@/components/segment-styles.ts";
import {
  getPlayedLevel,
  LEVEL_NAMES,
  LEVELS,
  type Level,
} from "@/game/levels.ts";
import type { Puzzle } from "@/game/types.ts";

type Props = {
  slug: string;
  puzzle: Pick<Puzzle, "minMoves" | "mediumStart" | "easyStart">;
  /** The player's best at each level; with none, the row is left out. */
  bests?: Partial<Record<Level, number>>;
  /** The level preselected. */
  selected: Level;
  /** Where Close goes; unset, the picker can't be closed. */
  closeHref?: string;
};

const { group, radio, segment, tones } = SEGMENT_STYLES;

const TONES = { easy: tones.easy, medium: tones.right, hard: tones.hard };

/** One level's radio, the player's best under its name. */
function Segment({
  level,
  isChecked,
  best,
}: {
  level: Level;
  isChecked: boolean;
  /** Unset, there is no row; null, no best at this level. */
  best?: number | null;
}) {
  return (
    <label className={clsx(segment, TONES[level], "flex-col gap-0")}>
      <input
        type="radio"
        name="level"
        value={level}
        defaultChecked={isChecked}
        className={radio}
      />
      {LEVEL_NAMES[level]}
      {best !== undefined && (
        <span className="text-0 text-text-3 tabular-nums">
          {best === null ? (
            <>
              <span aria-hidden="true">–</span>
              <span className="sr-only">Not solved yet</span>
            </>
          ) : (
            `best ${best}`
          )}
        </span>
      )}
    </label>
  );
}

/** Stays on hard from now on. Shows only with Hard checked; a lower pick ignores it. */
function HardModeBox() {
  return (
    <label
      className={clsx(
        "hidden items-center justify-center gap-2 text-text-2 text-1",
        "group-has-[input[value=hard]:checked]:flex",
      )}
    >
      <input type="checkbox" name="hard_mode" className="shrink-0" />
      Hard mode for every puzzle
    </label>
  );
}

/** Asks which level to play. Works without JS. */
export function LevelDialog(props: Props) {
  const { slug, puzzle, bests = {}, selected, closeHref } = props;
  const hasBest = Object.keys(bests).length > 0;
  // Levels on one board share its best
  const getBest = (level: Level) =>
    hasBest ? (bests[getPlayedLevel(puzzle, level)] ?? null) : undefined;

  return (
    <Dialog>
      <h2 className="text-fl-2 font-semibold text-text-1">Pick a level</h2>

      <form
        method="post"
        action={`/puzzles/${slug}`}
        data-offline-ok="level"
        className="group flex flex-col gap-fl-2"
      >
        <fieldset className={group}>
          <legend className="sr-only">Level</legend>
          {LEVELS.map((level) => (
            <Segment
              key={level}
              level={level}
              isChecked={level === selected}
              best={getBest(level)}
            />
          ))}
        </fieldset>

        <HardModeBox />

        <DialogActions
          dismiss={
            closeHref && (
              <a href={closeHref} className={DISMISS} data-offline-ok="close">
                Close
              </a>
            )
          }
        >
          <button type="submit" className="btn" autofocus>
            Play
          </button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
