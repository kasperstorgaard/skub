import { type Signal, useSignal } from "@preact/signals";
import { clsx } from "clsx/lite";
import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";

import { useArrowKeys } from "@/client/keyboard.ts";
import { replaceLocation, useLocation } from "@/client/location.ts";
import { Board as BoardView } from "@/components/board.tsx";
import { getSolveForm, getSolvePostHref } from "@/game/actions/solve.ts";
import { getSlides } from "@/game/board.ts";
import {
  derivePlayRules,
  derivePlayState,
  type PlayState,
} from "@/game/puzzle-state.ts";
import type { ScoreKind } from "@/game/score.ts";
import type { Board, Direction, Move, Puzzle } from "@/game/types.ts";
import { decodeStateOrEmpty, getMovesHref } from "@/game/url.ts";
import { PlayControls } from "@/islands/play-controls.tsx";
import { ScoreBadge } from "@/islands/score-badge.tsx";
import { submitForm } from "@/lib/submit-form.ts";

type PuzzleRootProps = {
  slug: string;
  /** The player's name, once they have one. */
  name: string | null;
  /** The stars earned on this puzzle. */
  stars: ScoreKind[];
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

/**
 * A solve made here saves itself, then the page shows the server's answer for
 * the landing URL: its dialogs come from the URL and the player, as without JS.
 * Leaving a solved board drops the dialog it showed.
 */
function useAutosave(
  { solved, moves, flash }: Pick<PlayState, "solved" | "moves" | "flash">,
  { slug, name, stars }: Pick<PuzzleRootProps, "slug" | "name" | "stars">,
) {
  const wasSolved = useRef(solved);

  useEffect(() => {
    if (solved === wasSolved.current) return;
    wasSolved.current = solved;

    if (!solved) {
      document.querySelector("dialog[data-modal]")?.remove();
      return;
    }

    const isSaved = stars.includes(flash ? "flash" : "solve");
    const save = async () => {
      // No name, or already saved: nothing to post, the server derives the dialog.
      if (!name || isSaved) return location.replace(location.href);

      try {
        const form = getSolveForm({ id: crypto.randomUUID(), name, moves });
        const result = await submitForm(
          getSolvePostHref({ slug, flash }),
          form,
        );
        location.replace(result.href);
      } catch {
        // Unrecorded, the celebration offers to save it.
        location.replace(location.href);
      }
    };
    save();
  }, [solved]);
}

/**
 * The one island on a puzzle page, so the board, controls and score share the
 * `href` signal. Moves rewrite the URL in place, so it holds the same state as
 * the links do without JS.
 */
export function PuzzleRoot(props: PuzzleRootProps) {
  const { slug, name, stars, puzzle, hasSolved, bestMoves, title, error } =
    props;
  const { href, onNavigate } = useHref(props.href);
  const url = new URL(href.value);
  const play = derivePlayState(url, puzzle);
  const { locked, minMoves } = derivePlayRules(puzzle, play);
  const { active } = decodeStateOrEmpty(url);

  useArrowMoves(href, play.board, {
    isEnabled: !play.solved && !locked,
    onNavigate,
  });
  useAutosave(play, { slug, name, stars });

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
