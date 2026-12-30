// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/** Which moves of a solution set up, or must come before, which others. */
import {
  getSlide,
  isPositionSame,
  resolveMoves,
} from "../../src/game/board.ts";
import type { Move, Piece, Position } from "../../src/game/types.ts";
import {
  findStop,
  type Stop,
  type StopEvent,
  stopEvents,
  type StudyBoard,
} from "./stop-events.ts";

export type Reason = "same-piece" | "stopper" | "cleared";

/** `from` and `to` are move indexes, `from` always the earlier one. */
export type Edge = { from: number; to: number } & (
  | { type: "enables"; reason: Reason }
  | { type: "precedes" }
);

export type DependencyGraph = { nodes: StopEvent[]; edges: Edge[] };

/** A board mid-solution; `ids[i]` is the starting index of `board.pieces[i]`. */
type State = { board: StudyBoard; ids: number[] };

function states(board: StudyBoard, moves: Move[], events: StopEvent[]) {
  let state: State = { board, ids: board.pieces.map((_, i) => i) };

  return moves.map((move, i) => {
    const before = state;
    const { pieceId, stop } = events[i];
    state = {
      board: resolveMoves(before.board, [move]),
      ids:
        stop.type === "hole"
          ? before.ids.filter((id) => id !== pieceId)
          : before.ids,
    };
    return before;
  });
}

// Moves one piece by hand. No cell means gone; a taken cell is already an obstacle.
function relocate(
  { board, ids }: State,
  pieceId: number,
  type: Piece["type"],
  cell: Position | null,
): State {
  const index = ids.indexOf(pieceId);
  const pieces = board.pieces.filter((_, i) => i !== index);
  const rest = ids.filter((id) => id !== pieceId);

  if (!cell || pieces.some((piece) => isPositionSame(piece, cell))) {
    return { board: { ...board, pieces }, ids: rest };
  }
  return {
    board: { ...board, pieces: [...pieces, { ...cell, type }] },
    ids: [...rest, pieceId],
  };
}

// A stand-in obstacle on a cell a piece has since left.
function obstruct({ board, ids }: State, cell: Position): State {
  if (board.pieces.some((piece) => isPositionSame(piece, cell))) {
    return { board, ids };
  }
  return {
    board: {
      ...board,
      pieces: [...board.pieces, { ...cell, type: "blocker" }],
    },
    ids: [...ids, -1],
  };
}

const stoppedBy = (stop: Stop) =>
  "pieceIds" in stop
    ? stop.pieceIds[0]
    : "pieceId" in stop
      ? stop.pieceId
      : null;

// Whether the move would land elsewhere, or on something else, from this state.
function isChanged({ board, ids }: State, event: StopEvent) {
  const slide = getSlide(event.from, event.direction, board)!;
  const mover = ids.indexOf(event.pieceId);
  const stop = findStop(board, slide, event.direction, mover, ids);

  return (
    !isPositionSame(slide.target, event.to) ||
    stop.type !== event.stop.type ||
    stoppedBy(stop) !== stoppedBy(event.stop)
  );
}

export function dependencyGraph(
  board: StudyBoard,
  moves: Move[],
): DependencyGraph {
  const nodes = stopEvents(board, moves);
  const before = states(board, moves, nodes);
  const edges: Edge[] = [];

  for (const [to, b] of nodes.entries()) {
    for (const [from, a] of nodes.slice(0, to).entries()) {
      const isLast = !nodes
        .slice(from + 1, to)
        .some((node) => node.pieceId === a.pieceId);

      if (a.pieceId === b.pieceId) {
        if (isLast) {
          edges.push({ from, to, type: "enables", reason: "same-piece" });
        }
        continue;
      }

      // An earlier move of the piece can only have cleared the way.
      const undone = isLast
        ? relocate(before[to], a.pieceId, a.pieceType, a.from)
        : obstruct(before[to], a.from);
      if (isChanged(undone, b)) {
        const stops = isLast && stoppedBy(b.stop) === a.pieceId;
        edges.push({
          from,
          to,
          type: "enables",
          reason: stops ? "stopper" : "cleared",
        });
        continue;
      }

      const cell = b.stop.type === "hole" ? null : b.to;
      if (isChanged(relocate(before[from], b.pieceId, b.pieceType, cell), a)) {
        edges.push({ from, to, type: "precedes" });
      }
    }
  }

  return { nodes, edges };
}

type Graph = { nodes: unknown[]; edges: Edge[] };

// Per move, the longest run of enabling moves leading into it.
function heights({ nodes, edges }: Graph, samePiece: boolean) {
  const result: number[] = [];

  for (const to of nodes.keys()) {
    const enablers = edges.filter(
      (edge) =>
        edge.to === to &&
        edge.type === "enables" &&
        (samePiece || edge.reason !== "same-piece"),
    );
    result.push(Math.max(0, ...enablers.map((e) => result[e.from] + 1)));
  }

  return result;
}

export const levels = (graph: Graph) => heights(graph, true);

/** Levels until a move first pays off; null when nothing builds on it. */
export function payoffSpans(graph: Graph): (number | null)[] {
  const level = levels(graph);

  return level.map((own, from) => {
    const spans = graph.edges
      .filter((edge) => edge.from === from && edge.type === "enables")
      .map((edge) => level[edge.to] - own);
    return spans.length ? Math.min(...spans) : null;
  });
}

/** Moves in the longest chain of `enables` edges. */
export const chainDepth = (
  graph: Graph,
  { samePiece }: { samePiece: boolean },
) => Math.max(0, ...heights(graph, samePiece).map((height) => height + 1));
