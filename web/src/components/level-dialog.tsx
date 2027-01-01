import { clsx } from "clsx/lite";

import { DialogActions } from "@/components/dialog-actions.tsx";
import { Dialog } from "@/components/dialog.tsx";
import { DISMISS } from "@/components/dismiss.ts";
import { SEGMENT_STYLES } from "@/components/segment-styles.ts";
import { Stars } from "@/components/stars.tsx";
import {
  getMovesBand,
  getOfferedLevels,
  LEVEL_NAMES,
  LEVELS,
  type Level,
} from "@/game/levels.ts";
import { getStarCeiling } from "@/game/score.ts";
import type { Puzzle } from "@/game/types.ts";

type Props = {
  slug: string;
  puzzle: Pick<
    Puzzle,
    "minMoves" | "mediumStart" | "easyStart" | "onboardingLevel"
  >;
  /** The level preselected. */
  selected: Level;
  /** Whether a level is remembered: ticks the box. */
  isRemembered: boolean;
  /** Where Close goes; unset, the picker can't be closed. */
  closeHref?: string;
};

const { group, radio, segment, tones } = SEGMENT_STYLES;

const TONES = { easy: tones.easy, medium: tones.right, hard: tones.hard };

// Written out in full, so Tailwind finds them.
const SHOWN = {
  easy: "group-has-[[value=easy]:checked]:block",
  medium: "group-has-[[value=medium]:checked]:block",
  hard: "group-has-[[value=hard]:checked]:block",
};

type SegmentProps = {
  level: Level;
  isChecked: boolean;
  isDisabled: boolean;
  isDescribed: boolean;
};

/** One level's radio. */
function Segment(props: SegmentProps) {
  const { level, isChecked, isDisabled, isDescribed } = props;

  return (
    <label className={clsx(segment, TONES[level])}>
      <input
        type="radio"
        name="level"
        value={level}
        defaultChecked={isChecked}
        disabled={isDisabled}
        aria-describedby={isDescribed ? `level-facts-${level}` : undefined}
        className={radio}
      />
      {LEVEL_NAMES[level]}
    </label>
  );
}

/** The moves to expect and the most stars here, shown while its level is picked. */
function Facts({ puzzle, level }: { puzzle: Props["puzzle"]; level: Level }) {
  const stars = getStarCeiling(puzzle, level);
  const { min, max } = getMovesBand(level);
  const spokenMoves = max ? `${min} to ${max}` : `${min} or more`;
  const spokenStars = stars === 1 ? "1 star" : `${stars} stars`;

  return (
    <p className={clsx("hidden text-1 text-text-2", SHOWN[level])}>
      <span aria-hidden="true">
        {max ? `${min}–${max}` : `${min}+`} move goal, up to{" "}
        <span className="inline-flex align-middle">
          <Stars score={{ stars, pioneer: false }} className="text-ui-1" />
        </span>
      </span>
      <span id={`level-facts-${level}`} className="sr-only">
        Goal: {spokenMoves} moves, up to {spokenStars}
      </span>
    </p>
  );
}

/** The selector, and under it the picked level's line. */
function Levels({ puzzle, selected }: Pick<Props, "puzzle" | "selected">) {
  // The pick doesn't change an onboarding board: all stay open, nothing is said.
  const isOnboarding = !!puzzle.onboardingLevel;
  const offered = isOnboarding ? LEVELS : getOfferedLevels(puzzle);
  // A level the puzzle lacks gives way to its top one.
  const checked = offered.includes(selected) ? selected : offered.at(-1);

  return (
    <>
      <fieldset className={group}>
        <legend className="sr-only">Level</legend>
        {LEVELS.map((level) => (
          <Segment
            key={level}
            level={level}
            isChecked={level === checked}
            isDisabled={!offered.includes(level)}
            isDescribed={!isOnboarding && offered.includes(level)}
          />
        ))}
      </fieldset>

      {!isOnboarding &&
        offered.map((level) => (
          <Facts key={level} puzzle={puzzle} level={level} />
        ))}
    </>
  );
}

/** Asks which level to play. Works without JS. */
export function LevelDialog(props: Props) {
  const { slug, puzzle, selected, isRemembered, closeHref } = props;

  return (
    <Dialog>
      <h2 className="text-fl-2 font-semibold text-text-1">Pick a level</h2>

      <form
        method="post"
        action={`/puzzles/${slug}`}
        data-offline-ok="level"
        className="group flex flex-col gap-fl-2"
      >
        <Levels puzzle={puzzle} selected={selected} />

        <DialogActions className="mt-fl-1">
          <button type="submit" className="btn" autofocus>
            Play
          </button>
        </DialogActions>

        {/* Offline, Play remembers nothing */}
        <label className="flex items-baseline gap-2 self-center text-text-2 text-1 in-data-offline:hidden">
          <input
            type="checkbox"
            name="remember"
            defaultChecked={isRemembered}
            className="shrink-0"
          />
          Remember my choice
        </label>

        {closeHref && (
          <a
            href={closeHref}
            className={clsx(DISMISS, "self-center")}
            data-offline-ok="close"
          >
            Close
          </a>
        )}
      </form>
    </Dialog>
  );
}
