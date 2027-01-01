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
  easy: "group-has-[[value=easy]:checked]:block",
  medium: "group-has-[[value=medium]:checked]:block",
  hard: "group-has-[[value=hard]:checked]:block",
};

type SegmentProps = { level: Level; isChecked: boolean; isDescribed: boolean };

/** One level's radio. */
function Segment({ level, isChecked, isDescribed }: SegmentProps) {
  return (
    <label className={clsx(segment, TONES[level])}>
      <input
        type="radio"
        name="level"
        value={level}
        defaultChecked={isChecked}
        aria-describedby={isDescribed ? `level-facts-${level}` : undefined}
        className={radio}
      />
      {LEVEL_NAMES[level]}
    </label>
  );
}

/** The moves to expect and the most stars here, shown while its level is picked. */
function Facts({ puzzle, level }: { puzzle: Props["puzzle"]; level: Level }) {
  const board = getPlayedLevel(puzzle, level);
  const stars = getStarCeiling(puzzle, board);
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
    <p className={clsx("hidden text-1 text-balance text-text-2", SHOWN[level])}>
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

/** The selector, and under it the picked level's line. */
function Levels({ puzzle, selected }: Pick<Props, "puzzle" | "selected">) {
  // The pick doesn't change an onboarding board, so nothing is said of it.
  const hasFacts = !puzzle.onboardingLevel;

  return (
    <>
      <fieldset className={group}>
        <legend className="sr-only">Level</legend>
        {LEVELS.map((level) => (
          <Segment
            key={level}
            level={level}
            isChecked={level === selected}
            isDescribed={hasFacts}
          />
        ))}
      </fieldset>

      {hasFacts && (
        // Fills the dialog's width without ever widening it.
        <div className="w-0 min-w-full">
          {LEVELS.map((level) => (
            <Facts key={level} puzzle={puzzle} level={level} />
          ))}
        </div>
      )}
    </>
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
        <Levels puzzle={puzzle} selected={selected} />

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
