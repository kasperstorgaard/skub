import { clsx } from "clsx/lite";

import { DialogActions } from "@/components/dialog-actions.tsx";
import { Dialog } from "@/components/dialog.tsx";
import { SEGMENT_STYLES } from "@/components/segment-styles.ts";
import { getLevelLine, type Level } from "@/game/levels.ts";

type Props = {
  slug: string;
  /** The levels on offer, lowest first. */
  levels: Level[];
};

const { group, radio, segment, tones } = SEGMENT_STYLES;

const ALL = ["easy", "medium", "hard"] as const;

// Disabled: dimmed, struck through, not clickable.
const DISABLED =
  "has-disabled:opacity-40 has-disabled:line-through has-disabled:cursor-not-allowed has-disabled:hover:text-text-2";

// A: dividers between segments, fill square inside, rounding on the container only.
const A_GROUP = clsx(
  "grid grid-flow-col auto-cols-fr m-0 p-0 min-w-0 overflow-hidden",
  "rounded-round bg-surface-2 border-0 divide-x divide-surface-4",
);
const A_SEGMENT = clsx(
  "relative flex items-center justify-center gap-2 py-2 px-2",
  "text-2 whitespace-nowrap cursor-pointer",
  "text-text-2 hover:text-text-1 has-checked:text-text-1",
  "has-focus-visible:outline-2 has-focus-visible:outline-brand",
  DISABLED,
);

// B: no dividers, only the checked segment is a pill.
const B_GROUP = group;
const B_SEGMENT = clsx(segment, DISABLED);

// Full class names, so Tailwind finds them. The checked level's line shows.
const LEVEL = {
  easy: {
    label: "Easy",
    tone: tones.easy,
    show: "group-has-[input[name=level][value=easy]:checked]:block",
  },
  medium: {
    label: "Medium",
    tone: tones.right,
    show: "group-has-[input[name=level][value=medium]:checked]:block",
  },
  hard: {
    label: "Hard",
    tone: tones.hard,
    show: "group-has-[input[name=level][value=hard]:checked]:block",
  },
} as const;

/** One row of all three levels; those the puzzle lacks are disabled. */
function Row({
  levels,
  top,
  name,
  group: groupClass,
  segment: segmentClass,
}: {
  levels: Level[];
  top: Level;
  name: string;
  group: string;
  segment: string;
}) {
  return (
    <fieldset className={groupClass}>
      <legend className="sr-only">Level</legend>
      {ALL.map((level) => (
        <label key={level} className={clsx(segmentClass, LEVEL[level].tone)}>
          <input
            type="radio"
            name={name}
            value={level}
            disabled={!levels.includes(level)}
            defaultChecked={level === top}
            className={radio}
          />
          {LEVEL[level].label}
        </label>
      ))}
    </fieldset>
  );
}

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
        <p className="text-1 text-text-2">A, dividers</p>
        <Row
          {...{ levels, top }}
          name="level"
          group={A_GROUP}
          segment={A_SEGMENT}
        />

        <p className="text-1 text-text-2">B, rounded active only</p>
        <Row
          {...{ levels, top }}
          name="levelB"
          group={B_GROUP}
          segment={B_SEGMENT}
        />

        <div className="text-text-2 text-center">
          {levels.map((level) => (
            <p key={level} className={clsx("hidden", LEVEL[level].show)}>
              {getLevelLine(levels, level)}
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
