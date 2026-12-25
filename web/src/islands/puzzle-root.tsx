import { type Signal, useSignal } from "@preact/signals";
import { clsx } from "clsx/lite";
import type { ComponentChildren, ComponentProps, RefObject } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";

import { useArrowKeys } from "@/client/keyboard.ts";
import { replaceLocation, useLocation } from "@/client/location.ts";
import {
  calculateMoveSpeed,
  type SwipeMove,
  useSwipe,
} from "@/client/swipe.ts";
import { Board as BoardView } from "@/components/board.tsx";
import { LevelLabel } from "@/components/level-label.tsx";
import { getHintPostHref } from "@/game/actions/hint.ts";
import { getSolveForm, getSolvePostHref } from "@/game/actions/solve.ts";
import { getSlides, type Slide } from "@/game/board.ts";
import type { Level } from "@/game/levels.ts";
import {
  type FallingPiece,
  getFallingPiece,
  getPortalLoop,
  getPortalWarp,
  getReplay,
  trackPieces,
} from "@/game/move-animation.ts";
import type { LevelVsTop } from "@/game/progress.ts";
import {
  derivePlayRules,
  derivePlayState,
  type PlayState,
} from "@/game/puzzle-state.ts";
import type { ScoreKind } from "@/game/score.ts";
import { encodeMoves } from "@/game/strings.ts";
import type { Board, Direction, Move, Position, Puzzle } from "@/game/types.ts";
import { decodeStateOrEmpty, getActiveHref, getMovesHref } from "@/game/url.ts";
import { HintDialog } from "@/islands/hint-dialog.tsx";
import { PlayControls } from "@/islands/play-controls.tsx";
import { ScoreBadge } from "@/islands/score-badge.tsx";
import { getBoardRippleDuration } from "@/lib/board-ripple.ts";
import { submitForm } from "@/lib/submit-form.ts";

type PuzzleRootProps = {
  slug: string;
  /** The player's name, once they have one. */
  name: string | null;
  /** The stars earned on this puzzle, at the highest level solved. */
  stars: ScoreKind[];
  /** This board's level against that top level: only the same level's result says what is saved. */
  levelVsTop: LevelVsTop;
  /** The page's URL: moves are applied to it in place. */
  href: string;
  puzzle: Pick<
    Puzzle,
    "board" | "flashStart" | "mediumStart" | "easyStart" | "minMoves"
  >;
  /** The player has solved before: the target shows, not a dash. */
  hasSolved: boolean;
  /** The puzzle's hint is spent (never in dev). */
  hintUsed: boolean;
  /** Dev has no hint limit: nothing marks the hint spent. */
  hasHintLimit: boolean;
  /** The level the board is played at, shown beside the name; none shows nothing. */
  level?: Level;
  /** The player's best, in place of the shortest. */
  bestMoves?: number;
  /** The board shows but takes no moves, as the tutorial's does until it is tried. */
  readonly?: boolean;
  /** Once hydrated the board plays its moves out from the start, as the tutorial's replay does. */
  replay?: boolean;
  /** The player's own draft: no hint, and a way back to editing. */
  preview?: boolean;
  /** Server-rendered, slotted in: the puzzle's name. */
  title: ComponentChildren;
  /** Server-rendered, slotted in: the tutorial nudge. */
  nudge?: ComponentChildren;
  /** Server-rendered, slotted in: shown when the URL's moves don't play. */
  error?: ComponentChildren;
};

type MovesOptions = {
  /** Hydrated and playable: without JS the links take the taps, nothing covers the board. */
  isEnabled: boolean;
  onNavigate: (href: string) => void;
};

// Arrow keys carry no speed of their own.
const KEY_VELOCITY = 1; // px/ms

/** A teleporting slide records the portal it went in by. */
function getSlideMove(src: Position, slide: Slide): Move {
  const [firstLeg] = slide.segments;

  return slide.segments.length > 1
    ? [src, slide.target, firstLeg[firstLeg.length - 1]]
    : [src, slide.target];
}

/** The hint tool: a form post, so it works without JS too. */
function getHintTool(
  slug: string,
  { play, locked, used }: { play: PlayState; locked: boolean; used: boolean },
) {
  return {
    action: getHintPostHref({ slug, flash: play.flash, level: play.level }),
    used,
    // Nothing to hint from a solved board or a piece circling between portals
    disabled: locked || play.solved,
  };
}

/** Beside the board: the hint dialog while the page and URL ask for it. */
function Asides({
  props,
  href,
  play,
  start,
  minMoves,
  onNavigate,
  hintUsed,
}: {
  props: PuzzleRootProps;
  href: Signal<string>;
  play: PlayState;
  start: Board;
  minMoves: number;
  onNavigate: (href: string) => void;
  /** Set once a hint is found and spent. */
  hintUsed: Signal<boolean>;
}) {
  // The URL asks for it, in place or from the server; a solved or errored board has its own state
  const isHintOpen =
    new URL(href.value).searchParams.get("hint") === "1" &&
    !props.preview &&
    !play.solved &&
    !play.error;

  return (
    <>
      {isHintOpen && (
        <HintDialog
          href={href}
          hintUsed={props.hasHintLimit ? hintUsed : undefined}
          action={getHintPostHref({
            slug: props.slug,
            flash: play.flash,
            level: play.level,
          })}
          {...{ start, minMoves, onNavigate }}
          board={play.board}
          moves={play.moves}
          hideMinMoves={!props.hasSolved}
        />
      )}
    </>
  );
}

/** The board can act now: lift the inert the page set for JS. */
function useLiftInert(boardRef: RefObject<HTMLElement>) {
  useEffect(() => {
    if (boardRef.current) boardRef.current.inert = false;
  }, []);
}

/**
 * Arrow keys slide the selected piece, a swipe the piece it starts on: the
 * move goes into the URL. The swipe's speed sets the slide's.
 */
function useMoves(
  href: Signal<string>,
  board: Board,
  { isEnabled, onNavigate }: MovesOptions,
) {
  const boardRef = useRef<HTMLDivElement>(null);
  const swipeRegionRef = useRef<HTMLDivElement>(null);
  const state = decodeStateOrEmpty(href.value);
  const { active } = state;

  const play = (
    src: Position,
    { direction, velocity, cellSize }: SwipeMove,
  ) => {
    const slide = getSlides(src, board)[direction];
    // No slide: the swipe only selects the piece.
    if (!slide)
      return onNavigate(getActiveHref(src, { ...state, href: href.value }));

    boardRef.current?.style.setProperty(
      "--piece-speed",
      `${calculateMoveSpeed(src, slide.target, { velocity, cellSize })}ms`,
    );

    const move = getSlideMove(src, slide);
    onNavigate(getMovesHref([move], { ...state, href: href.value }));
  };

  useArrowKeys({
    isEnabled,
    onArrowKey: (direction: Direction) => {
      if (!active) return;

      const cellSize =
        (boardRef.current?.getBoundingClientRect().width ?? 0) / 8;
      play(active, { direction, velocity: KEY_VELOCITY, cellSize });
    },
  });

  useSwipe(swipeRegionRef, boardRef, {
    pieces: board.pieces,
    onSwipe: play,
    isEnabled,
  });

  useLiftInert(boardRef);

  // Touch is the region's only while the board is playable
  return { boardRef, swipeRegionRef: isEnabled ? swipeRegionRef : undefined };
}

const CONTROLS = clsx(
  // Mobile: as far under the board as the old footer's controls sat
  "max-lg:mt-fl-4",
  "lg:absolute lg:ml-fl-1 lg:left-full lg:top-1/2 lg:-translate-y-1/2",
);

/** The moves played out from the start, once the board is hydrated: server-rendered animation would restart. */
function useReplay(start: Board, moves: Move[], isOn: boolean) {
  return useMemo(
    () => (isOn ? getReplay(start, moves) : undefined),
    [encodeMoves(moves), isOn],
  );
}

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
 * What the board animates for the moves played here. Nothing animates on the
 * page as it arrived: the board shows where the URL's moves leave it.
 */
function useMoveAnimations(
  start: Board,
  play: Pick<PlayState, "moves" | "solved" | "flash" | "level">,
) {
  const { moves, solved } = play;
  // `start` is rebuilt each render; Flash and the level change it
  const movesKey = `${play.flash}:${play.level}:${encodeMoves(moves)}`;
  const solvedOnArrival = useRef(solved);
  const hasMounted = useRef(false);
  const playedCount = useRef(moves.length);
  const [isHydrated, setIsHydrated] = useState(false);
  const [fall, setFall] = useState<FallingPiece | null>(null);

  useEffect(() => {
    hasMounted.current = true;
    setIsHydrated(true);
  }, []);

  // Derived in the render that moves the piece: an effect would run a render
  // late, after the plain transition has already dragged it straight across.
  const warp = useMemo(
    () => (hasMounted.current ? getPortalWarp(start, moves) : null),
    [movesKey],
  );
  const loop = useMemo(
    () => (isHydrated ? getPortalLoop(start, moves) : null),
    [movesKey, isHydrated],
  );

  // A hole removes the piece outright: keep it mounted for a beat to drop away.
  useEffect(() => {
    const isNewMove = moves.length > playedCount.current;
    playedCount.current = moves.length;

    if (isNewMove) setFall(getFallingPiece(start, moves));
  }, [movesKey]);

  return {
    pieces: trackPieces(start, moves),
    warp,
    loop,
    fall,
    onFallDone: () => setFall(null),
    isHydrated,
    // Only a solve made here ripples; a solved board that arrived stays still.
    ripple: solved && !solvedOnArrival.current,
  };
}

type AutosaveProps = Pick<PuzzleRootProps, "slug" | "name"> & {
  isSaved: boolean;
};

/**
 * A solve made here saves itself, then the page shows the server's answer for
 * the landing URL: its dialogs come from the URL and the player, as without JS.
 * Leaving a solved board reloads it, so the server drops the dialog.
 */
function useAutosave(
  { solved, moves, flash, level, board }: PlayState,
  { slug, name, isSaved }: AutosaveProps,
  isPreview = false, // a draft is never saved, nor reloaded
) {
  const wasSolved = useRef(solved);
  useEffect(() => {
    if (isPreview || solved === wasSolved.current) return;
    wasSolved.current = solved;

    if (!solved) {
      location.replace(location.href);
      return;
    }

    // The landing waits for the slide and the ripple to play out, unless motion is reduced.
    const isReduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rippled = new Promise((resolve) =>
      setTimeout(
        resolve,
        board.destination && !isReduced
          ? getBoardRippleDuration(board.destination)
          : 0,
      ),
    );
    const land = async (href: string) => {
      await rippled;
      location.replace(href);
    };

    const save = async () => {
      // No name, or already saved: nothing to post, the server derives the dialog.
      if (!name || isSaved) return land(location.href);

      try {
        const form = getSolveForm({ id: crypto.randomUUID(), name, moves });
        const result = await submitForm(
          getSolvePostHref({ slug, flash, level }),
          form,
        );
        await land(result.href);
      } catch {
        // Unrecorded, the celebration offers to save it.
        await land(location.href);
      }
    };
    save();
  }, [solved]);
}

/** What the score badge shows: the target, hidden until the player has solved, and their best. */
function getBadge(
  { hasSolved, bestMoves }: Pick<PuzzleRootProps, "hasSolved" | "bestMoves">,
  minMoves: number,
) {
  return { minMoves, hideMinMoves: !hasSolved, bestMoves };
}

/** Throwaway: `?look=1|2|3` flips the header layout, 1 by default. */
function getLook(href: string) {
  const look = new URL(href).searchParams.get("look");
  return look === "2" || look === "3" || look === "4" ? look : "1";
}

type HeaderProps = {
  title: ComponentChildren;
  level?: Level;
  look: "1" | "2" | "3" | "4";
  badge: ComponentProps<typeof ScoreBadge>;
};

/** Look 1: the title left; level above the score on the right, edges aligned. */
function TitleRow({ title, level, look, badge }: HeaderProps) {
  return (
    <div className="flex items-end justify-between gap-fl-1 flex-wrap">
      {title}
      {look === "1" && (
        <div className="grid justify-items-end">
          {level && <LevelLabel level={level} small />}
          <ScoreBadge {...badge} compact smallTarget />
        </div>
      )}
      {(look === "2" || look === "4") && (
        <p
          className={clsx(
            "w-full flex items-baseline gap-fl-1",
            look === "4" && "justify-end",
          )}
        >
          {level && <LevelLabel level={level} />}
          <ScoreBadge {...badge} bare smallTarget />
        </p>
      )}
    </div>
  );
}

/** Look 3: under the board, a quiet status bar: the level left, the count right. */
function StatusBar({ level, badge }: Pick<HeaderProps, "level" | "badge">) {
  return (
    <div className="flex items-baseline justify-between gap-fl-1 mt-fl-2">
      {level ? <LevelLabel level={level} /> : <span />}
      <ScoreBadge {...badge} bare smallTarget />
    </div>
  );
}

type BoardPlayProps = Pick<
  ComponentProps<typeof BoardView>,
  "boardRef" | "swipeRegionRef"
> &
  Omit<ReturnType<typeof useMoveAnimations>, "isHydrated"> & {
    locked: boolean;
    replay: ReturnType<typeof useReplay>;
    onNavigate: (href: string) => void;
    play: PlayState;
    href: Signal<string>;
    hint: ReturnType<typeof getHintTool> | undefined;
    preview?: boolean;
    nudge: ComponentChildren;
    status?: ComponentChildren;
  };

/** The board, and the controls beside it. */
function BoardPlay({
  play,
  href,
  hint,
  boardRef,
  swipeRegionRef,
  locked,
  onNavigate,
  nudge,
  preview,
  status,
  ...animations
}: BoardPlayProps) {
  return (
    <div className="relative">
      <BoardView
        board={play.board}
        moves={play.moves}
        {...animations}
        boardRef={boardRef}
        swipeRegionRef={swipeRegionRef}
        active={decodeStateOrEmpty(href.value).active}
        href={href.value}
        solved={play.solved}
        flash={play.flash}
        locked={locked}
        onNavigate={onNavigate}
      />

      {status}

      <PlayControls
        href={href}
        onNavigate={onNavigate}
        hint={hint}
        edit={preview}
        className={CONTROLS}
      />

      {nudge}
    </div>
  );
}

/**
 * The one island on a puzzle page, so the board, controls and score share the
 * `href` signal. Moves rewrite the URL in place, so it holds the same state as
 * the links do without JS.
 */
export function PuzzleRoot(props: PuzzleRootProps) {
  const { slug, name, stars, puzzle, title, level, error } = props;
  const { href, onNavigate } = useHref(props.href);
  const look = getLook(href.value);
  const url = new URL(href.value);
  const play = derivePlayState(url, puzzle);
  const rules = derivePlayRules(puzzle, play);
  const { start, minMoves } = rules;
  const locked = rules.locked || !!props.readonly;
  const badge = { ...getBadge(props, minMoves), href };
  const { isHydrated, ...animations } = useMoveAnimations(start, play);
  const replay = useReplay(start, play.moves, isHydrated && !!props.replay);
  // Spent in place: the page's flag is stale until it reloads
  const hintUsed = useSignal(props.hintUsed);
  const { boardRef, swipeRegionRef } = useMoves(href, play.board, {
    isEnabled: isHydrated && !play.solved && !locked,
    onNavigate,
  });
  // Only the top level's own result says it is saved; other boards post.
  const isSaved =
    props.levelVsTop === "same" &&
    stars.includes(play.flash ? "flash" : "solve");
  useAutosave(play, { slug, name, isSaved }, props.preview);

  return (
    <>
      <TitleRow {...{ title, level, look }} {...{ badge }} />

      {play.error && error}

      <BoardPlay
        {...{ play, href, locked, onNavigate, boardRef, swipeRegionRef }}
        {...animations}
        replay={replay}
        nudge={props.nudge}
        preview={props.preview}
        status={look === "3" && <StatusBar {...{ level, badge }} />}
        hint={
          props.preview
            ? undefined
            : getHintTool(slug, { play, locked, used: hintUsed.value })
        }
      />

      <Asides
        {...{ props, href, play, start, minMoves, onNavigate, hintUsed }}
      />
    </>
  );
}
