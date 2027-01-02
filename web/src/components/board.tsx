import { clsx } from "clsx/lite";
import type { ComponentChildren, Ref } from "preact";

import { BoardFallingPiece } from "@/components/board-falling-piece.tsx";
import { Icon } from "@/components/icon.tsx";
import { X } from "@/components/icons/x.ts";
import { InertUntilHydrated } from "@/components/inert-until-hydrated.tsx";
import { PortalRings } from "@/components/portal-rings.tsx";
import { getGrid, isPositionSame } from "@/game/board.ts";
import { getGuides, type Guide } from "@/game/guides.ts";
import type { FallingPiece, TrackedPiece } from "@/game/move-animation.ts";
import type {
  Board as PuzzleBoard,
  Move,
  Piece,
  Position,
  Wall,
} from "@/game/types.ts";
import {
  decodeStateOrEmpty,
  type GameState,
  getActiveHref,
  getMovesHref,
  getReplaySpeed,
} from "@/game/url.ts";
import {
  getWallShapes,
  WALL_BEND_RADIUS,
  WALL_RADIUS,
  WALL_WIDTH,
} from "@/game/wall-runs.ts";
import { getRippleDelay, TILE_DURATION_MS } from "@/lib/board-ripple.ts";
import {
  buildPortalKeyframes,
  buildPortalLoopKeyframes,
  buildReplayKeyframes,
  type KeyframeStop,
  loopDuration,
  loopName,
  type PortalLoop,
  type PortalWarp,
  warpDuration,
  warpName,
} from "@/lib/replay.ts";

type BoardProps = {
  /** The board's element, for swipes and the slide speed they set. */
  boardRef?: Ref<HTMLDivElement>;
  /** Names the board for the page's view transition. */
  transitionName?: string;
  /** The region that reads swipes on touch screens, once the board is playable. */
  swipeRegionRef?: Ref<HTMLDivElement>;
  /** The board after the moves played. */
  board: PuzzleBoard;
  moves: Move[];
  /** The selected piece: its guides are links. */
  active?: Position;
  /** The pieces on the board, each with the id it started with. */
  pieces: TrackedPiece[];
  /** The slide the last move took through a portal: the piece warps. */
  warp?: PortalWarp | null;
  /** The circuit a looped piece repeats. */
  loop?: PortalLoop | null;
  /** The piece the last move dropped in a hole. */
  fall?: FallingPiece | null;
  onFallDone?: () => void;
  /** The moves play out from the start, one a second, ending on the board shown. */
  replay?: { stops: KeyframeStop[]; dropped: TrackedPiece[] };
  /** The pieces where a replay begins: with JS they show there until it plays. */
  opening?: TrackedPiece[];
  /** The board was just solved: its tiles ripple out from the destination. */
  ripple?: boolean;
  /** The page's URL: every link is this with the next state in its query. */
  href: string;
  solved: boolean;
  /** A piece circles between portals: no moves until it is undone. */
  locked?: boolean;
  /** The piece types that move in place, showing a new player they can be picked. */
  wiggle?: Record<Piece["type"], boolean>;
  /** With JS the links play in place: it gets each link's href instead of a navigation. */
  onNavigate?: (href: string) => void;
  /** The editor's board: every space is a link that selects it, and no move guides show. */
  editing?: boolean;
  /** The editor's solution: its lines drawn under the pieces, its numbers over them. */
  under?: ComponentChildren;
  over?: ComponentChildren;
};

/**
 * The board as the server draws it: every piece a link that selects it, and
 * every guide of the selected piece a link that makes the move.
 */
export function Board(props: BoardProps) {
  const { board, moves, ripple, active, editing } = props;
  const state = { moves, active };
  const guides = getBoardGuides(props);

  return (
    <BoardSwipeRegion region={props.swipeRegionRef}>
      <div
        ref={props.boardRef}
        style={getBoardStyle(props)}
        // Its links play in place
        data-offline-ok
        className={clsx(
          "board relative grid gap-(--gap) w-full",
          "grid-cols-[repeat(8,var(--space-w))] grid-rows-[repeat(8,var(--space-w))]",
          "print:[--space-w:62px]! print:[--gap:var(--size-2)]!",
        )}
      >
        <BoardSpaces
          active={active}
          destination={ripple ? board.destination : undefined}
          getHref={
            editing
              ? (space) => getActiveHref(space, { ...state, href: props.href })
              : undefined
          }
          onNavigate={props.onNavigate}
        />

        <BoardHazards holes={board.holes} portals={board.portals} />

        {editing && active && <BoardActiveCell {...active} />}

        {board.destination && <BoardDestination {...board.destination} />}

        <BoardWalls walls={board.walls} />

        <BoardGuides {...props} guides={guides} state={state} />

        {props.under}

        <BoardPieces {...props} state={state} />

        {props.over}
      </div>
      <InertUntilHydrated />
    </BoardSwipeRegion>
  );
}

function getBoardGuides({
  board,
  active,
  href,
  solved,
  locked,
  editing,
}: BoardProps) {
  if (solved || locked || editing) return [];

  // The hinted move's guide blinks, with or without a selected piece
  const hint = decodeStateOrEmpty(href).hint?.move;
  return getGuides(board, { active, hint });
}

/**
 * Wraps the board for touch swipes: a pointer-coarse region reaching `fl-4`
 * past it, without moving it. Taps reach the links inside natively.
 */
function BoardSwipeRegion({
  region,
  children,
}: {
  region?: Ref<HTMLDivElement>;
  children: ComponentChildren;
}) {
  return (
    <div
      ref={region}
      className={clsx("-m-fl-4 p-fl-4", region && "pointer-coarse:touch-none")}
    >
      {children}
    </div>
  );
}

type BoardPiecesProps = Pick<
  BoardProps,
  | "pieces"
  | "warp"
  | "loop"
  | "fall"
  | "replay"
  | "opening"
  | "onFallDone"
  | "moves"
  | "active"
  | "href"
  | "solved"
  | "locked"
  | "wiggle"
  | "onNavigate"
> & { state: GameState };

function BoardPieces({
  pieces,
  warp,
  loop,
  fall,
  replay,
  opening,
  onFallDone,
  moves,
  active,
  href,
  solved,
  locked,
  wiggle,
  onNavigate,
  state,
}: BoardPiecesProps) {
  return (
    <>
      {pieces.map((piece) => (
        <BoardPiece
          key={piece.id}
          {...piece}
          warp={warp?.id === piece.id ? warp : undefined}
          loop={loop?.id === piece.id ? loop : undefined}
          href={getActiveHref(piece, { ...state, href })}
          isActive={!!active && isPositionSame(piece, active)}
          isReadonly={solved || locked}
          isWiggling={!solved && !locked && !replay && wiggle?.[piece.type]}
          replay={replay && "piece"}
          from={opening?.find(({ id }) => id === piece.id)}
          onNavigate={onNavigate}
        />
      ))}

      {opening && <BoardSwallowed opening={opening} pieces={pieces} />}
      {replay && <BoardReplay replay={replay} moves={moves} />}
      {warp && <style>{buildPortalKeyframes(warp)}</style>}
      {loop && <style>{buildPortalLoopKeyframes(loop)}</style>}

      {fall && (
        <BoardFallingPiece
          key={`fall-${fall.to.x}-${fall.to.y}-${moves.length}`}
          {...fall}
          onDone={() => onFallDone?.()}
        />
      )}
    </>
  );
}

/** Until the replay plays, the pieces it will swallow: without JS they stay gone. */
function BoardSwallowed({
  opening,
  pieces,
}: {
  opening: TrackedPiece[];
  pieces: TrackedPiece[];
}) {
  return opening
    .filter((start) => !pieces.some(({ id }) => id === start.id))
    .map((piece) => (
      <BoardPiece key={piece.id} {...piece} href="#" isReadonly needsJs />
    ));
}

/** A swallowed piece is gone from the board shown: it falls at its move. */
function BoardReplay({
  replay,
  moves,
}: {
  replay: NonNullable<BoardProps["replay"]>;
  moves: Move[];
}) {
  return (
    <>
      {replay.dropped.map((piece) => (
        <BoardPiece
          key={piece.id}
          {...piece}
          href="#"
          isReadonly
          replay="dropped"
        />
      ))}

      <style>{buildReplayKeyframes(replay.stops, moves.length)}</style>
    </>
  );
}

type BoardGuidesProps = Pick<BoardProps, "href" | "onNavigate"> & {
  guides: Guide[];
  state: GameState;
};

function BoardGuides({ guides, state, href, onNavigate }: BoardGuidesProps) {
  return guides.map((guide) => (
    <MoveGuide
      {...guide}
      href={
        // The board's moves are the played ones, so they end at the cursor.
        getMovesHref([guide.move], {
          ...state,
          cursor: state.moves.length,
          href,
        })
      }
      onNavigate={onNavigate}
    />
  ));
}

function getReplayStyle(moveCount: number, href: string) {
  return {
    "--replay-len": moveCount,
    "--replay-speed": `${1 / (getReplaySpeed(href) ?? 1)}s`,
    "--replay-duration": "calc(var(--replay-len) * var(--replay-speed))",
  };
}

function getBoardStyle({
  replay,
  moves,
  href,
  board,
  active,
  transitionName,
}: Pick<
  BoardProps,
  "replay" | "moves" | "href" | "board" | "active" | "transitionName"
>) {
  const activePiece = board.pieces.find(
    (piece) => active && isPositionSame(piece, active),
  );

  return {
    ...(replay && getReplayStyle(moves.length, href)),
    viewTransitionName: transitionName,
    "--active-bg": activePiece
      ? activePiece.type === "puck"
        ? "var(--color-ui-2)"
        : "var(--color-ui-3)"
      : null,
    "--hint-bg": "var(--color-ui-contrast)",
    "--gap": "var(--size-1)",
    // Walls, and their offsets from a tile edge
    "--wall-w": `${WALL_WIDTH}px`,
    "--wall-radius": `${WALL_RADIUS}px`,
    "--wall-bend": `${WALL_BEND_RADIUS}px`,
    "--wall-in": "calc(var(--gap) / 2 + var(--wall-w) / 2)",
    "--wall-tuck":
      "calc(var(--wall-in) - var(--wall-bend) + var(--wall-radius))",
    "--wall-bend-out":
      "calc(var(--gap) / 2 - var(--wall-w) / 2 + var(--wall-bend))",
    // 39px at 412px. On mobile the board is deliberately narrower than
    // Main, so swipes start clear of the screen-edge gestures.
    "--space-w": "clamp(40px - var(--gap), 9.4666vw, 56px)",
    "--tile-ripple-duration": `${TILE_DURATION_MS}ms`,
  };
}

/** Walls as grid items, pulled onto the line mid-gap */
function BoardWalls({ walls }: { walls: Wall[] }) {
  const { runs, bends } = getWallShapes(walls);

  return (
    <>
      {runs.map((run) => {
        const isVertical = run.orientation === "vertical";

        return (
          <div
            key={`${run.orientation}-${run.x}-${run.y}`}
            className={clsx(
              "board-wall rounded-(--wall-radius) bg-ui-4 pointer-events-none",
              isVertical
                ? "justify-self-start w-(--wall-w) -ml-(--wall-in)"
                : "self-start h-(--wall-w) -mt-(--wall-in)",
              RUN_END_CLASS[run.orientation][0][run.ends[0]],
              RUN_END_CLASS[run.orientation][1][run.ends[1]],
            )}
            style={{
              gridColumn: isVertical
                ? `${run.x + 1}`
                : `${run.x + 1} / span ${run.span}`,
              gridRow: isVertical
                ? `${run.y + 1} / span ${run.span}`
                : `${run.y + 1}`,
            }}
          />
        );
      })}

      {bends.map((bend) => (
        <div
          key={`bend-${bend.x}-${bend.y}`}
          className={clsx(
            "board-wall place-self-start size-(--wall-bend) border-ui-4 pointer-events-none",
            BEND_CLASS[`${bend.horizontal}-${bend.vertical}`],
          )}
          style={{ gridColumn: `${bend.x + 1}`, gridRow: `${bend.y + 1}` }}
        />
      ))}
    </>
  );
}

// Start and end margins per end kind
const RUN_END_CLASS = {
  vertical: [
    { free: "", joined: "-mt-(--wall-in)", bent: "-mt-(--wall-tuck)" },
    { free: "", joined: "-mb-(--wall-in)", bent: "-mb-(--wall-tuck)" },
  ],
  horizontal: [
    { free: "", joined: "-ml-(--wall-in)", bent: "-ml-(--wall-tuck)" },
    { free: "", joined: "-mr-(--wall-in)", bent: "-mr-(--wall-tuck)" },
  ],
};

// A bend in the cell below-right of its corner, drawing the outside of the turn
const BEND_CLASS = {
  "right-down":
    "-ml-(--wall-in) -mt-(--wall-in) border-l-(length:--wall-w) border-t-(length:--wall-w) rounded-tl-(--wall-bend)",
  "left-down":
    "-ml-(--wall-bend-out) -mt-(--wall-in) border-r-(length:--wall-w) border-t-(length:--wall-w) rounded-tr-(--wall-bend)",
  "right-up":
    "-ml-(--wall-in) -mt-(--wall-bend-out) border-l-(length:--wall-w) border-b-(length:--wall-w) rounded-bl-(--wall-bend)",
  "left-up":
    "-ml-(--wall-bend-out) -mt-(--wall-bend-out) border-r-(length:--wall-w) border-b-(length:--wall-w) rounded-br-(--wall-bend)",
};

function BoardSpaces({
  active,
  destination,
  getHref,
  onNavigate,
}: {
  /** The selected space. */
  active?: Position;
  destination?: Position;
  /** The editor's spaces are links that select them. */
  getHref?: (space: Position) => string;
  onNavigate?: (href: string) => void;
}) {
  return getGrid().map((row) =>
    row.map((space) => (
      <BoardSpace
        {...space}
        destination={destination}
        href={getHref?.(space)}
        isActive={!!active && isPositionSame(space, active)}
        onNavigate={onNavigate}
      />
    )),
  );
}

function BoardSpace({
  x,
  y,
  destination,
  href,
  isActive,
  onNavigate,
}: Position & {
  destination?: Position;
  isActive?: boolean;
  /** The editor's space is a link that selects it. */
  href?: string;
  onNavigate?: (href: string) => void;
}) {
  const className = clsx(
    "board-space grid col-[calc(var(--x)+1)] row-[calc(var(--y)+1)] aspect-square rounded-1",
    "border-1 border-stone-9 border-b-1 border-r-1 border-r-stone-7 border-b-stone-7",
    destination && "tile-ripple",
  );
  const style = {
    "--x": x,
    "--y": y,
    ...(destination && {
      "--ripple-tx": Math.sign(x - destination.x),
      "--ripple-ty": Math.sign(y - destination.y),
      "--ripple-delay": `${getRippleDelay({ x, y }, destination)}ms`,
    }),
  };

  if (!href) return <div className={className} style={style} />;

  return (
    <a
      href={href}
      className={className}
      style={style}
      aria-label={`space at ${x},${y}`}
      aria-current={isActive ? true : undefined}
      onClick={(event) => {
        if (!onNavigate) return;
        event.preventDefault();
        onNavigate(href);
      }}
    />
  );
}

/**
 * The editor's selection tint, drawn as its own cell rather than on the space
 * beneath, because a hole or a portal fills its cell opaquely and would bury it.
 */
function BoardActiveCell({ x, y }: Position) {
  return (
    <div
      className={clsx(
        "col-[calc(var(--x)+1)] row-[calc(var(--y)+1)] w-full aspect-square",
        // Positioned: a portal's wrapper is, and it would paint above this
        "relative rounded-1 bg-brand/30 animate-blink pointer-events-none",
      )}
      style={{ "--x": x, "--y": y }}
    />
  );
}

function BoardHazards({
  holes,
  portals,
}: {
  holes: Position[];
  portals: Position[];
}) {
  return (
    <>
      {holes.map((hole) => (
        <BoardHole key={`hole-${hole.x}-${hole.y}`} {...hole} />
      ))}

      {portals.map((portal) => (
        <BoardPortal key={`portal-${portal.x}-${portal.y}`} {...portal} />
      ))}
    </>
  );
}

function BoardHole({ x, y }: Position) {
  return (
    <div
      className={clsx(
        "col-[calc(var(--x)+1)] row-[calc(var(--y)+1)] w-full aspect-square",
        "board-hole rounded-1 bg-hole overflow-hidden pointer-events-none",
      )}
      style={{ "--x": x, "--y": y }}
    >
      {/* A fine hatch, so the void reads as a surface rather than a gap in the
          render — the only cue on themes whose ground is already black. */}
      <div
        className={clsx(
          "size-full opacity-8",
          "bg-[repeating-linear-gradient(45deg,#fff_0_1px,transparent_1px_5px)]",
        )}
      />
    </div>
  );
}

function BoardPortal({ x, y }: Position) {
  return (
    <div
      className={clsx(
        "col-[calc(var(--x)+1)] row-[calc(var(--y)+1)] w-full aspect-square",
        "board-portal relative overflow-hidden rounded-1 pointer-events-none",
      )}
      style={{ "--x": x, "--y": y }}
    >
      <PortalRings />
    </div>
  );
}

function BoardDestination({ x, y }: Position) {
  return (
    <div
      className={clsx(
        "col-[calc(var(--x)+1)] w-full row-[calc(var(--y)+1)]",
        "board-destination aspect-square flex items-center justify-center pointer-events-none",
        "border-2 border-ui-1",
      )}
      style={{
        "--x": x,
        "--y": y,
      }}
    >
      <Icon icon={X} className="text-ui-1 text-[calc(var(--space-w)-4px)]" />
    </div>
  );
}

type MoveGuideProps = Guide & {
  href: string;
  onNavigate?: (href: string) => void;
};

// `to` is the end of the slide's first leg, not where the piece comes to rest —
// a slide through a portal is drawn only as far as the portal it goes in by.
function MoveGuide({ move, to, href, isHint, onNavigate }: MoveGuideProps) {
  const [active] = move;
  const isVertical = active.x === to.x;

  return (
    <>
      {/* Guide strip from active to target */}
      <div
        className={clsx(
          "bg-(--active-bg) opacity-20 pointer-events-none",
          isHint && "bg-(--hint-bg)/50 animate-blink",
        )}
        style={
          isVertical
            ? {
                gridColumnStart: `${active.x + 1}`,
                gridRowStart: `${Math.min(active.y, to.y) + 1}`,
                gridRowEnd: `${Math.max(active.y, to.y) + 2}`,
              }
            : {
                gridColumnStart: `${Math.min(active.x, to.x) + 1}`,
                gridColumnEnd: `${Math.max(active.x, to.x) + 2}`,
                gridRowStart: `${active.y + 1}`,
              }
        }
      />

      {/* Clickable target position */}
      <a
        href={href}
        onClick={(event) => {
          if (!onNavigate) return;
          event.preventDefault();
          onNavigate(href);
        }}
        className={clsx(
          "w-full aspect-square border-2 place-self-center col-[calc(var(--x)+1)] row-[calc(var(--y)+1)]",
          "border-(--active-bg)",
          isHint && "border-(--hint-bg) animate-blink",
        )}
        style={{
          "--x": to.x,
          "--y": to.y,
        }}
        aria-label={`move to ${move[1].x},${move[1].y}`}
        tabIndex={-1}
      />
    </>
  );
}

type BoardPieceProps = Piece & {
  id: string;
  /** Plays its move on the replay's keyframes; a dropped piece shrinks into its hole. */
  replay?: "piece" | "dropped";
  /** With JS the piece shows here, not where it ends up. */
  from?: Position;
  needsJs?: boolean;
  warp?: PortalWarp;
  loop?: PortalLoop;
  href: string;
  isActive?: boolean;
  isReadonly?: boolean;
  isWiggling?: boolean;
  onNavigate?: (href: string) => void;
};

/**
 * A slide through a portal is not a straight line, so it animates on generated
 * keyframes; a loop circles until the move is undone.
 */
function getPieceAnimations({
  id,
  replay,
  warp,
  loop,
}: Pick<BoardPieceProps, "id" | "replay" | "warp" | "loop">) {
  // Kept at its opening keyframe until its move, not painted where it ends up
  if (replay) {
    const name = `replay-${id}`;
    const duration =
      "var(--replay-duration) var(--replay-easing, ease-in-out) both";
    return {
      piece: `${name} ${duration}`,
      shape: replay === "dropped" ? `${name}-drop ${duration}` : undefined,
    };
  }

  if (warp) {
    const name = warpName(warp);
    const duration = `${warpDuration(warp)}ms linear`;
    return {
      piece: `${name} ${duration}`,
      shape: `${name}-squish ${duration}`,
    };
  }

  if (loop) {
    const name = loopName(loop.id);
    const duration = `${loopDuration(loop)}ms linear infinite`;
    return {
      piece: `${name} ${duration}`,
      shape: `${name}-squish ${duration}`,
    };
  }

  return { piece: undefined, shape: undefined };
}

function BoardPieceShape({
  type,
  animation,
  isWiggling,
}: Pick<Piece, "type"> & { animation?: string; isWiggling?: boolean }) {
  return (
    <div
      style={{ animation }}
      className={clsx(
        "w-full h-full",
        type === "puck" && "board-puck bg-ui-2 rounded-round",
        type === "blocker" && "board-blocker bg-ui-3 rounded-1",
        isWiggling && type === "puck" && "pulse-puck",
        isWiggling && type === "blocker" && "jiggle",
      )}
    />
  );
}

/** Where a piece sits, and where it shows until a replay plays. */
function getPieceStyle({ x, y, from }: BoardPieceProps, animation?: string) {
  return {
    "--x": x,
    "--y": y,
    "--pad": "min(20%,var(--size-2))",
    animation,
    ...(from && { "--from-x": from.x, "--from-y": from.y }),
  };
}

function BoardPiece(props: BoardPieceProps) {
  const { id, x, y, type, href, isReadonly, isActive, onNavigate } = props;
  const { from, needsJs } = props;
  const animation = getPieceAnimations(props);

  return (
    <a
      id={id}
      href={isReadonly ? "#" : href}
      onClick={(event) => {
        if (!onNavigate) return;
        event.preventDefault();
        if (!isReadonly) onNavigate(href);
      }}
      // Focus selects, so the arrow keys have a piece to move
      onFocus={() => {
        if (!isReadonly) onNavigate?.(href);
      }}
      data-replay={props.replay ? "" : undefined}
      style={getPieceStyle(props, animation.piece)}
      className={clsx(
        // position all pieces in the same grid spot, then translate them to their x/y position
        "col-start-1 row-start-1 w-full h-full p-(--pad)",
        needsJs ? "hidden js:grid" : "grid",
        // Important, to beat the inline position
        from && "js:[--x:var(--from-x)]! js:[--y:var(--from-y)]!",
        "translate-x-[calc((var(--space-w)+var(--gap))*var(--x))]",
        "translate-y-[calc((var(--space-w)+var(--gap))*var(--y))]",
        // Keyframed pieces drive --x/--y themselves
        !animation.piece &&
          "transition-transform duration-(--piece-speed,200ms) ease-out",
        isReadonly && "pointer-events-none",
      )}
      tabIndex={isReadonly ? -1 : 0}
      aria-label={`${type} at ${x},${y}`}
      aria-current={isActive ? true : undefined}
    >
      <BoardPieceShape
        type={type}
        animation={animation.shape}
        isWiggling={props.isWiggling}
      />
    </a>
  );
}
