import { clsx } from "clsx/lite";

import { DialogActions } from "@/components/dialog-actions.tsx";
import { Dialog } from "@/components/dialog.tsx";
import { DISMISS } from "@/components/dismiss.ts";
import { SEGMENT_STYLES } from "@/components/segment-styles.ts";
import { Stars } from "@/components/stars.tsx";
import {
  getMovesBand,
  getPlayedLevel,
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
  /** Where Close goes; unset, the picker can't be closed. */
  closeHref?: string;
};

const { group, radio, segment, tones } = SEGMENT_STYLES;

const TONES = { easy: tones.easy, medium: tones.right, hard: tones.hard };

type SegmentProps = {
  puzzle: Props["puzzle"];
  level: Level;
  isChecked: boolean;
};

/** One level's radio, with the moves to expect and the most stars here. */
function Segment({ puzzle, level, isChecked }: SegmentProps) {
  // Onboarding boards don't change with the pick, so it only describes the level.
  const board = puzzle.onboardingLevel ? level : getPlayedLevel(puzzle, level);
  const stars = puzzle.onboardingLevel ? 0 : getStarCeiling(puzzle, board);
  const { min, max } = getMovesBand(board);
  const spokenMoves = max ? `${min} to ${max}` : `${min} or more`;
  const spokenStars = stars === 1 ? "1 star" : `${stars} stars`;
  const ceiling = stars > 0 ? `, up to ${spokenStars}` : "";
  const name = `${LEVEL_NAMES[level]}, ${spokenMoves} moves${ceiling}`;

  return (
    <label className={clsx(segment, TONES[level])}>
      <input
        type="radio"
        name="level"
        value={level}
        defaultChecked={isChecked}
        aria-label={name}
        className={radio}
      />
      <span className="flex flex-col items-center">
        {LEVEL_NAMES[level]}
        <span aria-hidden="true" className="text-1 text-text-2">
          {max ? `${min}–${max}` : `${min}+`} moves
        </span>
        {stars > 0 && (
          // Picked, the knock-out ring would show on the segment's tint.
          <span
            aria-hidden="true"
            className="flex [--star-knockout:var(--color-surface-2)] [label:has(:checked)_&]:[--star-knockout:transparent]"
          >
            <Stars score={{ stars, pioneer: false }} className="text-ui-1" />
          </span>
        )}
      </span>
    </label>
  );
}

/** Asks which level to play. Works without JS. */
export function LevelDialog(props: Props) {
  const { slug, puzzle, selected, closeHref } = props;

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
            <Segment
              key={level}
              puzzle={puzzle}
              level={level}
              isChecked={level === selected}
            />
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
