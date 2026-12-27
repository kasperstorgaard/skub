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

// Full class names, so Tailwind finds them. The checked level's line shows.
const LEVEL = {
  easy: {
    label: "Easy",
    tone: tones.easy,
    show: "group-has-[input[value=easy]:checked]:block",
  },
  medium: {
    label: "Medium",
    tone: tones.right,
    show: "group-has-[input[value=medium]:checked]:block",
  },
  hard: {
    label: "Hard",
    tone: tones.hard,
    show: "group-has-[input[value=hard]:checked]:block",
  },
} as const;

const ALL = ["easy", "medium", "hard"] as const;

// A level the puzzle lacks: dimmed, not clickable.
const OFF =
  "has-disabled:opacity-40 has-disabled:cursor-not-allowed has-disabled:hover:text-text-2";

/** One level's radio; a level the puzzle lacks is disabled. */
function Segment({
  level,
  isOffered,
  isTop,
}: {
  level: Level;
  isOffered: boolean;
  isTop: boolean;
}) {
  return (
    <label className={clsx(segment, LEVEL[level].tone, OFF)}>
      <input
        type="radio"
        name="level"
        value={level}
        disabled={!isOffered}
        defaultChecked={isTop}
        className={radio}
      />
      {LEVEL[level].label}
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

/** Asks which level to play, the highest on offer preselected. Works without JS. */
export function LevelDialog({ slug, levels }: Props) {
  const top = levels[levels.length - 1];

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
          {ALL.map((level) => (
            <Segment
              key={level}
              level={level}
              isOffered={levels.includes(level)}
              isTop={level === top}
            />
          ))}
        </fieldset>

        <div className="text-text-2 text-center">
          {levels.map((level) => (
            <p key={level} className={clsx("hidden", LEVEL[level].show)}>
              {getLevelLine(levels, level)}
            </p>
          ))}
        </div>

        <HardModeBox />

        <DialogActions>
          <button type="submit" className="btn" autofocus>
            Play
          </button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
