import { type Signal, useSignal } from "@preact/signals";
import { clsx } from "clsx/lite";
import type {
  ComponentChildren,
  ComponentProps,
  RefObject,
  VNode,
} from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";

import { useArrowKeys } from "@/client/keyboard.ts";
import { replaceLocation, useLocation } from "@/client/location.ts";
import {
  calculateMoveSpeed,
  type SwipeMove,
  useSwipe,
} from "@/client/swipe.ts";
import { Board as BoardView } from "@/components/board.tsx";
import { getHintPostHref } from "@/game/actions/hint.ts";
import {
  getSavedHref,
  getSolveForm,
  getSolvePostHref,
} from "@/game/actions/solve.ts";
import { getSlides, type Slide } from "@/game/board.ts";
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
  /** The player's best, in place of the shortest. */
  bestMoves?: number;
  /** The board shows but takes no moves, as the tutorial's does until it is tried. */
  readonly?: boolean;
  /** Once hydrated the board plays its moves out from the start, as the tutorial's replay does. */
  replay?: boolean;
  /** A solve the server can't be reached for is kept on the device. */
  keepsSolves?: boolean;
  /** Posts a solve already saved too, so it gets its dialog: a repeat is harmless. */
  postsRepeats?: boolean;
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

type AutosaveProps = Pick<PuzzleRootProps, "slug" | "name" | "keepsSolves"> & {
  isSaved: boolean;
};

/** Only the top level's own result says it is saved; other boards post. */
function isSolveSaved(
  { levelVsTop, stars, postsRepeats }: PuzzleRootProps,
  { flash }: PlayState,
) {
  return (
    !postsRepeats &&
    levelVsTop === "same" &&
    stars.includes(flash ? "flash" : "solve")
  );
}

/**
 * A queued solve stays in place: its address is marked saved, so a reload online
 * doesn't offer to save it again, and its dialog is loaded only now.
 */
async function showQueued(solve: Parameters<typeof getSavedHref>[0]) {
  history.replaceState(history.state, "", getSavedHref(solve));
  const [{ OfflineSolveDialog }, { findNextPuzzle }] = await Promise.all([
    import("@/components/offline-solve-dialog.tsx"),
    import("@/lib/next-puzzle.ts"),
  ]);
  const nextSlug = await findNextPuzzle(solve.slug);

  return <OfflineSolveDialog href={location.href} nextSlug={nextSlug} />;
}

/** Waits for the slide and the ripple to play out, unless motion is reduced. */
function waitForRipple({ destination }: Board) {
  const isReduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  return new Promise((resolve) =>
    setTimeout(
      resolve,
      destination && !isReduced ? getBoardRippleDuration(destination) : 0,
    ),
  );
}

/**
 * A solve made here saves itself, then the page shows the server's answer for
 * the landing URL: its dialogs come from the URL and the player, as without JS.
 * Leaving a solved board reloads it, so the server drops the dialog. A queued
 * solve stays in place, and its dialog is returned.
 */
function useAutosave(
  { solved, moves, flash, level, board }: PlayState,
  { slug, name, isSaved, keepsSolves }: AutosaveProps,
  isPreview = false, // a draft is never saved, nor reloaded
) {
  const [offlineDialog, setOfflineDialog] = useState<VNode>();
  const wasSolved = useRef(solved);
  useEffect(() => {
    if (isPreview || solved === wasSolved.current) return;
    wasSolved.current = solved;

    if (!solved) {
      location.replace(location.href);
      return;
    }

    const rippled = waitForRipple(board);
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
          { queue: keepsSolves },
        );
        if (result.kind === "landed") return await land(result.href);

        await rippled;
        setOfflineDialog(await showQueued({ slug, moves, flash, level }));
      } catch {
        // Unrecorded, the celebration offers to save it.
        await land(location.href);
      }
    };
    save();
  }, [solved]);

  return solved && offlineDialog;
}

/** The puzzle's name, and its score beside it. */
function TitleRow({
  title,
  badge,
}: {
  title: ComponentChildren;
  badge: ComponentChildren;
}) {
  return (
    <div className="flex items-end justify-between gap-fl-1 flex-wrap">
      {title}
      {badge}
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
  const { slug, puzzle, hasSolved, bestMoves, title, error } = props;
  const { href, onNavigate } = useHref(props.href);
  const url = new URL(href.value);
  const play = derivePlayState(url, puzzle);
  const rules = derivePlayRules(puzzle, play);
  const { start, minMoves } = rules;
  const locked = rules.locked || !!props.readonly;
  const badge = { minMoves, hideMinMoves: !hasSolved, bestMoves };
  const { isHydrated, ...animations } = useMoveAnimations(start, play);
  const replay = useReplay(start, play.moves, isHydrated && !!props.replay);
  // Spent in place: the page's flag is stale until it reloads
  const hintUsed = useSignal(props.hintUsed);
  const { boardRef, swipeRegionRef } = useMoves(href, play.board, {
    isEnabled: isHydrated && !play.solved && !locked,
    onNavigate,
  });
  const offlineDialog = useAutosave(
    play,
    { ...props, isSaved: isSolveSaved(props, play) },
    props.preview,
  );

  return (
    <>
      <TitleRow title={title} badge={<ScoreBadge {...badge} href={href} />} />

      {play.error && error}

      <BoardPlay
        {...{ play, href, locked, onNavigate, boardRef, swipeRegionRef }}
        {...animations}
        replay={replay}
        nudge={props.nudge}
        preview={props.preview}
        hint={
          props.preview
            ? undefined
            : getHintTool(slug, { play, locked, used: hintUsed.value })
        }
      />

      <Asides
        {...{ props, href, play, start, minMoves, onNavigate, hintUsed }}
      />

      {offlineDialog}
    </>
  );
}
