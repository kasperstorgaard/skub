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

// Written out in full, so Tailwind finds them.
const SHOWN = {
  easy: "group-has-[[value=easy]:checked]:visible",
  medium: "group-has-[[value=medium]:checked]:visible",
  hard: "group-has-[[value=hard]:checked]:visible",
};

/** One level's radio. */
function Segment({ level, isChecked }: { level: Level; isChecked: boolean }) {
  return (
    <label className={clsx(segment, TONES[level])}>
      <input
        type="radio"
        name="level"
        value={level}
        defaultChecked={isChecked}
        aria-describedby={`level-facts-${level}`}
        className={radio}
      />
      {LEVEL_NAMES[level]}
    </label>
  );
}

/** The moves to expect and the most stars here, shown while its level is picked. */
function Facts({ puzzle, level }: { puzzle: Props["puzzle"]; level: Level }) {
  // Onboarding boards don't change with the pick, so it only describes the level.
  const board = puzzle.onboardingLevel ? level : getPlayedLevel(puzzle, level);
  const stars = puzzle.onboardingLevel ? 0 : getStarCeiling(puzzle, board);
  const { min, max } = getMovesBand(board);
  // A level the puzzle lacks plays its top one, so say that up front.
  const lead =
    board === level
      ? ""
      : `This puzzle has no ${level} level. ${LEVEL_NAMES[board]} is its top: `;
  const spokenMoves = max ? `${min} to ${max}` : `${min} or more`;
  const spokenStars = stars === 1 ? "1 star" : `${stars} stars`;
  const ceiling = stars > 0 ? `, up to ${spokenStars}` : "";

  return (
    // Stacked in one cell, so the dialog keeps its size whichever shows.
    <p
      className={clsx(
        "invisible col-start-1 row-start-1 text-1 text-text-2",
        SHOWN[level],
      )}
    >
      <span aria-hidden="true">
        {lead}
        {max ? `${min}–${max}` : `${min}+`} moves
        {stars > 0 && (
          <>
            ,{" "}
            <span className="whitespace-nowrap">
              up to{" "}
              <span className="inline-flex align-middle">
                <Stars
                  score={{ stars, pioneer: false }}
                  className="text-ui-1"
                />
              </span>
            </span>
          </>
        )}
      </span>
      <span id={`level-facts-${level}`} className="sr-only">
        {lead}
        {spokenMoves} moves{ceiling}
      </span>
    </p>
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
        className="group flex flex-col gap-fl-2"
      >
        <fieldset className={group}>
          <legend className="sr-only">Level</legend>
          {LEVELS.map((level) => (
            <Segment key={level} level={level} isChecked={level === selected} />
          ))}
        </fieldset>

        <div className="grid">
          {LEVELS.map((level) => (
            <Facts key={level} puzzle={puzzle} level={level} />
          ))}
        </div>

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
