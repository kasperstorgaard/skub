import { clsx } from "clsx/lite";

import { DialogActions } from "@/components/dialog-actions.tsx";
import { Dialog } from "@/components/dialog.tsx";
import { DISMISS } from "@/components/dismiss.ts";
import { SEGMENT_STYLES } from "@/components/segment-styles.ts";
import { LEVEL_NAMES, LEVELS, type Level } from "@/game/levels.ts";

type Props = {
  slug: string;
  /** The level preselected. */
  selected: Level;
  /** Where Close goes; unset, the picker can't be closed. */
  closeHref?: string;
};

const { group, radio, segment, tones } = SEGMENT_STYLES;

const TONES = { easy: tones.easy, medium: tones.right, hard: tones.hard };

/** One level's radio. */
function Segment({ level, isChecked }: { level: Level; isChecked: boolean }) {
  return (
    <label className={clsx(segment, TONES[level])}>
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

/** Asks which level to play. Works without JS. */
export function LevelDialog(props: Props) {
  const { slug, selected, closeHref } = props;

  return (
    <Dialog>
      <h2 className="text-fl-2 font-semibold text-text-1">Pick a level</h2>

      <form
        method="post"
        action={`/puzzles/${slug}`}
        data-offline-ok="level"
        className="flex flex-col gap-fl-2"
      >
        <fieldset className={group}>
          <legend className="sr-only">Level</legend>
          {LEVELS.map((level) => (
            <Segment key={level} level={level} isChecked={level === selected} />
          ))}
        </fieldset>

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
