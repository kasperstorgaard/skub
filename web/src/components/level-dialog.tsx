import { clsx } from "clsx/lite";

import { DialogActions } from "@/components/dialog-actions.tsx";
import { Dialog } from "@/components/dialog.tsx";
import { DISMISS } from "@/components/dismiss.ts";
import { SEGMENT_STYLES } from "@/components/segment-styles.ts";
import {
  getLevelLine,
  LEVEL_NAMES,
  LEVELS,
  type Level,
} from "@/game/levels.ts";
import type { Puzzle } from "@/game/types.ts";

type Props = {
  slug: string;
  puzzle: Pick<Puzzle, "minMoves" | "mediumStart" | "easyStart">;
  /** The level preselected. */
  selected: Level;
  /** Where Close goes; unset, the picker can't be closed. */
  closeHref?: string;
};

const { group, radio, segment, tones } = SEGMENT_STYLES;

// Full class names, so Tailwind finds them. The checked level's line shows.
const LEVEL = {
  easy: {
    tone: tones.easy,
    show: "group-has-[input[value=easy]:checked]:block",
  },
  medium: {
    tone: tones.right,
    show: "group-has-[input[value=medium]:checked]:block",
  },
  hard: {
    tone: tones.hard,
    show: "group-has-[input[value=hard]:checked]:block",
  },
} as const;

function Segment({ level, isChecked }: { level: Level; isChecked: boolean }) {
  return (
    <label className={clsx(segment, LEVEL[level].tone)}>
      <input
        type="radio"
        name="level"
        value={level}
        defaultChecked={isChecked}
        className={radio}
      />
      {LEVEL_NAMES[level]}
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
export function LevelDialog({ slug, puzzle, selected, closeHref }: Props) {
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
            <Segment key={level} level={level} isChecked={level === selected} />
          ))}
        </fieldset>

        <div className="text-text-2 text-center">
          {LEVELS.map((level) => (
            <p key={level} className={clsx("hidden", LEVEL[level].show)}>
              {getLevelLine(puzzle, level)}
            </p>
          ))}
        </div>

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
