import { type Signal, useSignal } from "@preact/signals";
import { clsx } from "clsx/lite";
import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";

import { useArrowKeys } from "#/client/keyboard.ts";
import { replaceLocation, useLocation } from "#/client/location.ts";
import { Board as BoardView } from "#/components/board.tsx";
import { getSlides } from "#/game/board.ts";
import { derivePlayRules, derivePlayState } from "#/game/puzzle-state.ts";
import type { Board, Direction, Move, Puzzle } from "#/game/types.ts";
import { decodeStateOrEmpty, getMovesHref } from "#/game/url.ts";
import { PlayControls } from "#/islands/play-controls.tsx";
import { ScoreBadge } from "#/islands/score-badge.tsx";

type PuzzleRootProps = {
  /** The page's URL: moves are applied to it in place. */
  href: string;
  puzzle: Pick<Puzzle, "board" | "flashStart" | "minMoves">;
  /** The player has solved before: the target shows, not a dash. */
  hasSolved: boolean;
  /** The player's best, in place of the shortest. */
  bestMoves?: number;
  /** Server-rendered, slotted in: the puzzle's name. */
  title: ComponentChildren;
  /** Server-rendered, slotted in: shown when the URL's moves don't play. */
  error?: ComponentChildren;
};

type ArrowMovesOptions = {
  isEnabled: boolean;
  onNavigate: (href: string) => void;
};

/** Arrow keys slide the selected piece: the move goes into the URL. */
function useArrowMoves(
  href: Signal<string>,
  board: Board,
  { isEnabled, onNavigate }: ArrowMovesOptions,
) {
  const state = decodeStateOrEmpty(href.value);
  const { active } = state;

  useArrowKeys({
    isEnabled,
    onArrowKey: (direction: Direction) => {
      const slide = active && getSlides(active, board)[direction];
      if (!active || !slide) return;

      // A teleporting slide records the portal it went in by.
      const [firstLeg] = slide.segments;
      const move: Move =
        slide.segments.length > 1
          ? [active, slide.target, firstLeg[firstLeg.length - 1]]
          : [active, slide.target];

      onNavigate(getMovesHref([move], { ...state, href: href.value }));
    },
  });
}

const CONTROLS = clsx(
  // Mobile: as far under the board as the old footer's controls sat
  "max-lg:mt-fl-4",
  "lg:absolute lg:ml-fl-1 lg:left-full lg:top-1/2 lg:-translate-y-1/2",
);

/** The URL as a signal, and a way to play moves into it. */
function useHref(initial: string) {
  const href = useSignal(initial);
  useLocation(href);

  // Playing on leaves a reported ?error= behind
  const onNavigate = (next: string) => {
    const url = new URL(next);
    url.searchParams.delete("error");
    replaceLocation(href, url.href);
  };

  return { href, onNavigate };
}

/** A solve made here has no dialog yet: reloading has the server derive it from the URL. */
function useReloadOnSolve(solved: boolean) {
  const wasSolved = useRef(solved);

  useEffect(() => {
    if (solved && !wasSolved.current) location.reload();
    wasSolved.current = solved;
  }, [solved]);
}

/**
 * The one island on a puzzle page, so the board, controls and score share the
 * `href` signal. Moves rewrite the URL in place, so it holds the same state as
 * the links do without JS.
 */
export function PuzzleRoot(props: PuzzleRootProps) {
  const { puzzle, hasSolved, bestMoves, title, error } = props;
  const { href, onNavigate } = useHref(props.href);
  const url = new URL(href.value);
  const play = derivePlayState(url, puzzle);
  const { locked, minMoves } = derivePlayRules(puzzle, play);
  const { active } = decodeStateOrEmpty(url);

  useArrowMoves(href, play.board, {
    isEnabled: !play.solved && !locked,
    onNavigate,
  });
  useReloadOnSolve(play.solved);

  return (
    <>
      <div className="flex items-end justify-between gap-fl-1 flex-wrap">
        {title}
        <ScoreBadge
          minMoves={minMoves}
          href={href}
          hideMinMoves={!hasSolved}
          bestMoves={bestMoves}
        />
      </div>

      {play.error && error}

      <div className="relative">
        <BoardView
          board={play.board}
          moves={play.moves}
          active={active}
          href={href.value}
          solved={play.solved}
          flash={play.flash}
          locked={locked}
          onNavigate={onNavigate}
        />

        <PlayControls
          href={href}
          onNavigate={onNavigate}
          className={CONTROLS}
        />
      </div>
    </>
  );
}
