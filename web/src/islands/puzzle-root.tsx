import { type Signal, useSignal } from "@preact/signals";
import { clsx } from "clsx/lite";
import type { ComponentChildren, ComponentProps, VNode } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";

import { useArrowKeys } from "@/client/keyboard.ts";
import { useLiftInert } from "@/client/lift-inert.ts";
import { replaceLocation, useLocation } from "@/client/location.ts";
import {
  calculateMoveSpeed,
  type SwipeMove,
  useSwipe,
} from "@/client/swipe.ts";
import { Board as BoardView } from "@/components/board.tsx";
import { LevelBadge } from "@/components/level-badge.tsx";
import { getHintPostHref } from "@/game/actions/hint.ts";
import { getSolveForm, getSolvePostHref } from "@/game/actions/solve.ts";
import { getSlides, isPositionSame, type Slide } from "@/game/board.ts";
import { getStartHint } from "@/game/hint.ts";
import { getNamedLevel, type Level } from "@/game/levels.ts";
import {
  type FallingPiece,
  getFallingPiece,
  getPortalLoop,
  getPortalWarp,
  getReplay,
  trackPieces,
} from "@/game/move-animation.ts";
import {
  derivePlayRules,
  derivePlayState,
  type PlayState,
} from "@/game/puzzle-state.ts";
import { encodeMoves } from "@/game/strings.ts";
import type {
  Board,
  Direction,
  Move,
  Piece,
  Position,
  Puzzle,
} from "@/game/types.ts";
import { decodeStateOrEmpty, getActiveHref, getMovesHref } from "@/game/url.ts";
import { HintDialog } from "@/islands/hint-dialog.tsx";
import { PlayControls } from "@/islands/play-controls.tsx";
import { showQueued } from "@/islands/show-queued.tsx";
import { getBoardRippleDuration } from "@/lib/board-ripple.ts";
import { submitForm } from "@/lib/submit-form.ts";

type PuzzleRootProps = {
  slug: string;
  /** The player's name, once they have one. */
  name: string | null;
  /** The page's URL: moves are applied to it in place. */
  href: string;
  puzzle: Pick<
    Puzzle,
    "board" | "mediumStart" | "easyStart" | "minMoves" | "onboardingLevel"
  >;
  /** The level last picked, which the button names where it plays this board. */
  pickedLevel?: Level;
  /** The player is yet to finish the tutorial: the pieces wiggle. */
  isNew?: boolean;
  /** The player has solved before: the hint may name the shortest. */
  hasSolved: boolean;
  /** The puzzle's hint is spent (never in dev). */
  hintUsed: boolean;
  /** Dev has no hint limit: nothing marks the hint spent. */
  hasHintLimit: boolean;
  /** The player's best at the board's level. */
  bestMoves?: number;
  /** The board shows but takes no moves, as the tutorial's does until it is tried. */
  readonly?: boolean;
  /** Once hydrated the board plays its moves out from the start, as the tutorial's replay does. */
  replay?: boolean;
  /** A solve the server can't be reached for is kept on the device. */
  keepsSolves?: boolean;
  /** The player's own draft: no hint, and a way back to editing. */
  preview?: boolean;
  /** Server-rendered, slotted in: the puzzle's name. */
  title: ComponentChildren;
  /** Server-rendered, slotted in under the controls: a nudge, or the tutorial's watch prompt. */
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
    action: getHintPostHref({ slug, level: play.level }),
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
  const { searchParams } = new URL(href.value);
  // A dialog asked for by the URL wins over the hint: one at a time
  const isHintOpen =
    searchParams.get("hint") === "1" &&
    !searchParams.has("dialog") &&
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
            level: play.level,
          })}
          {...{ start, minMoves, onNavigate }}
          board={play.board}
          moves={play.moves}
          known={getStartHint(props.puzzle, play)}
          hideMinMoves={!props.hasSolved}
        />
      )}
    </>
  );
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

/**
 * The moves played out from the start, once the board is hydrated: server-rendered
 * animation would restart. Until then the board opens at the start.
 */
function useReplay(
  start: Board,
  moves: Move[],
  { isOn, isHydrated }: { isOn?: boolean; isHydrated: boolean },
) {
  const replay = useMemo(
    () => (isOn && isHydrated ? getReplay(start, moves) : undefined),
    [encodeMoves(moves), isOn, isHydrated],
  );
  const opening = isOn && !isHydrated ? trackPieces(start, []) : undefined;

  return { replay, opening };
}

/** A new player's pieces wiggle until one of their type has been picked. */
function useWiggle(isNew: boolean, { pieces }: Board, href: string) {
  const picked = useRef(new Set<Piece["type"]>()).current;
  const { active } = decodeStateOrEmpty(href);
  const piece = active && pieces.find((item) => isPositionSame(item, active));
  if (piece) picked.add(piece.type);

  return {
    puck: isNew && !picked.has("puck"),
    blocker: isNew && !picked.has("blocker"),
  };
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
  play: Pick<PlayState, "moves" | "solved" | "level">,
) {
  const { moves, solved } = play;
  // `start` is rebuilt each render; the level changes it
  const movesKey = `${play.level}:${encodeMoves(moves)}`;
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

type AutosaveProps = Pick<
  PuzzleRootProps,
  "slug" | "puzzle" | "name" | "keepsSolves"
>;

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
 * Every solve made here saves itself, a repeat too, then the page shows the
 * server's answer for the landing URL: its dialogs come from the URL and the player, as without JS.
 * Leaving a solved board reloads it, so the server drops the dialog. A queued
 * solve stays in place, and its dialog is returned.
 */
function useAutosave(
  play: PlayState,
  { slug, puzzle, name, keepsSolves }: AutosaveProps,
  isPreview = false, // a draft is never saved, nor reloaded
) {
  const { solved, moves, board } = play;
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

    const solve = { ...play, puzzle, slug };
    const save = async () => {
      // No name yet: the server answers with the name form.
      if (!name) return land(location.href);

      try {
        const form = getSolveForm({ id: crypto.randomUUID(), name, moves });
        const result = await submitForm(getSolvePostHref(solve), form, {
          queue: keepsSolves,
        });
        if (result.kind === "landed") return await land(result.href);

        await rippled;
        setOfflineDialog(await showQueued(solve, result.answered));
      } catch {
        // Unrecorded, the celebration offers to save it.
        await land(location.href);
      }
    };
    save();
  }, [solved]);

  return solved && offlineDialog;
}

/** The puzzle's name, and the level button beside it. */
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

/** The level and moves button; the editor's draft has no level to change. */
function getBadge(
  { puzzle, preview, bestMoves, pickedLevel }: PuzzleRootProps,
  play: PlayState,
  href: string,
) {
  return (
    <LevelBadge
      {...(!preview && {
        level: getNamedLevel(puzzle, play.level, pickedLevel),
        href,
      })}
      moves={play.moves.length}
      best={bestMoves}
    />
  );
}

type BoardPlayProps = Pick<
  ComponentProps<typeof BoardView>,
  "boardRef" | "swipeRegionRef" | "wiggle"
> &
  Omit<ReturnType<typeof useMoveAnimations>, "isHydrated"> &
  ReturnType<typeof useReplay> & {
    locked: boolean;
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
  const { slug, puzzle, title, error } = props;
  const { href, onNavigate } = useHref(props.href);
  const url = new URL(href.value);
  const play = derivePlayState(url, puzzle);
  const rules = derivePlayRules(puzzle, play);
  const { start, minMoves } = rules;
  const locked = rules.locked || !!props.readonly;
  const { isHydrated, ...animations } = useMoveAnimations(start, play);
  const replay = useReplay(start, play.moves, {
    isOn: props.replay,
    isHydrated,
  });
  // Spent in place: the page's flag is stale until it reloads
  const hintUsed = useSignal(props.hintUsed);
  const { boardRef, swipeRegionRef } = useMoves(href, play.board, {
    isEnabled: isHydrated && !play.solved && !locked,
    onNavigate,
  });
  const offlineDialog = useAutosave(play, props, props.preview);
  const wiggle = useWiggle(!!props.isNew, play.board, href.value);

  return (
    <>
      <TitleRow title={title} badge={getBadge(props, play, href.value)} />

      {play.error && error}

      <BoardPlay
        {...{ play, href, locked, onNavigate, boardRef, swipeRegionRef }}
        {...animations}
        {...replay}
        wiggle={wiggle}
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
