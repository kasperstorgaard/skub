import { clsx } from "clsx/lite";

import { DialogActions } from "@/components/dialog-actions.tsx";
import { Dialog } from "@/components/dialog.tsx";
import { SEGMENT_STYLES } from "@/components/segment-styles.ts";
import type { Level } from "@/game/levels.ts";

type Props = {
  slug: string;
  /** The levels on offer, lowest first. */
  levels: Level[];
};

const { group, radio, segment, tones } = SEGMENT_STYLES;

// Full class names, so Tailwind finds them. The checked level's line shows.
const LEVEL = {
  easy: {
    label: "Easy",
    tone: tones.easy,
    line: "A quick one.",
    show: "group-has-[input[value=easy]:checked]:block",
  },
  medium: {
    label: "Medium",
    tone: tones.right,
    line: "A little shorter.",
    show: "group-has-[input[value=medium]:checked]:block",
  },
  hard: {
    label: "Hard",
    tone: tones.hard,
    line: "The full puzzle.",
    show: "group-has-[input[value=hard]:checked]:block",
  },
} as const;

/** Asks which level to play, the highest on offer preselected. Works without JS. */
export function LevelDialog({ slug, levels }: Props) {
  const top = levels[levels.length - 1];

  return (
    <Dialog>
      <h2 className="text-fl-2 font-semibold text-text-1">Pick a level</h2>

      <form
        method="post"
        action={`/puzzles/${slug}/level`}
        data-level-form
        className="group flex flex-col gap-fl-2"
      >
        <fieldset className={group}>
          <legend className="sr-only">Level</legend>
          {levels.map((level) => (
            <label key={level} className={clsx(segment, LEVEL[level].tone)}>
              <input
                type="radio"
                name="level"
                value={level}
                defaultChecked={level === top}
                className={radio}
              />
              {LEVEL[level].label}
            </label>
          ))}
        </fieldset>

        <div className="text-text-2 text-center">
          {levels.map((level) => (
            <p key={level} className={clsx("hidden", LEVEL[level].show)}>
              {LEVEL[level].line}
            </p>
          ))}
        </div>

        <DialogActions>
          <button type="submit" className="btn">
            Play
          </button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
