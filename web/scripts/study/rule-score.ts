// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/** A short list of opinions, each a small bonus or penalty on one solution. */
import { computeTrails } from "../../src/game/scoring.ts";
import type { Board, Move, Position } from "../../src/game/types.ts";
import { dependencyGraph } from "./dependency.ts";
import type { StopEvent } from "./stop-events.ts";

/** Points per hit. */
export const WEIGHTS = {
  "only-clears": -0.5,
  "bounce-off-puck": 1,
  portal: 0.5,
  "puck-3x3": -1,
  "puck-2x2": -0.5,
  "few-bouncers": -0.5,
  "two-bouncers": 0.5,
  "three-bouncers": 1,
  "six-bouncers": -0.5,
  stack: -0.5,
  "small-area": -0.5,
  "large-area": 0.5,
};

export type Rule = keyof typeof WEIGHTS;

const START = 5;
const MAX = 10;
const SMALL_AREA = 16;
const LARGE_AREA = 22;

// The nearest piece in contact; a portal hold is contact with the exit's piece.
const contact = ({ stop }: StopEvent) =>
  "pieceIds" in stop
    ? { id: stop.pieceIds[0], type: stop.type }
    : "pieceId" in stop
      ? { id: stop.pieceId, type: stop.pieceType }
      : null;

const span = (values: number[]) =>
  Math.max(...values) - Math.min(...values) + 1;

const fits = (cells: Position[], size: number) =>
  span(cells.map((cell) => cell.x)) <= size &&
  span(cells.map((cell) => cell.y)) <= size;

// Whether the first or last `count` puck moves stay inside a `size` block.
function isCramped(puck: StopEvent[], count: number, size: number) {
  if (puck.length < count) return false;
  return [puck.slice(0, count), puck.slice(-count)].some((moves) =>
    fits([moves[0].from, ...moves.map((move) => move.to)], size),
  );
}

export function ruleScore(board: Board, moves: Move[]) {
  const { nodes, edges } = dependencyGraph(board, moves);
  const blockers = board.pieces.flatMap((piece, id) =>
    piece.type === "blocker" ? [id] : [],
  );
  const movesOf = (id: number) =>
    nodes.flatMap((node, i) => (node.pieceId === id ? [i] : []));

  const onlyClears = blockers.filter((id) => {
    const own = movesOf(id);
    if (own.length !== 1) return false;
    const reasons = new Set(
      edges.flatMap((edge) =>
        edge.from === own[0] && edge.type === "enables" ? [edge.reason] : [],
      ),
    );
    return reasons.has("cleared") && !reasons.has("stopper");
  });
  const used = blockers.filter(
    (id) =>
      movesOf(id).length || nodes.some((node) => contact(node)?.id === id),
  );
  const puck = nodes.filter((node) => node.pieceType === "puck");
  const cramped3 = isCramped(puck, 3, 3);
  const area = new Set(computeTrails(board, [moves])[0].map((cell) => cell.pos))
    .size;

  const hits: Record<Rule, number> = {
    "only-clears": onlyClears.length,
    "bounce-off-puck": nodes.filter(
      (node) => node.pieceType === "blocker" && contact(node)?.type === "puck",
    ).length,
    portal: Number(nodes.some((node) => node.portalled)),
    "puck-3x3": Number(cramped3),
    "puck-2x2": Number(!cramped3 && isCramped(puck, 2, 2)),
    "few-bouncers": Number(used.length < blockers.length / 2),
    "two-bouncers": Number(used.length === 2),
    "three-bouncers": Number(used.length >= 3),
    "six-bouncers": Number(blockers.length >= 6),
    stack: Number(nodes.some(({ stop }) => "stack" in stop && stop.stack >= 2)),
    "small-area": Number(area < SMALL_AREA),
    "large-area": Number(area >= LARGE_AREA),
  };

  const rules = Object.fromEntries(
    Object.entries(WEIGHTS).map(([rule, weight]) => {
      const count = hits[rule as Rule];
      // `|| 0` keeps an idle penalty from reading -0.
      return [rule, { hits: count, points: count * weight || 0 }];
    }),
  ) as Record<Rule, { hits: number; points: number }>;
  const sum = Object.values(rules).reduce(
    (total, rule) => total + rule.points,
    START,
  );

  return { rules, total: Math.min(MAX, Math.max(0, sum)) };
}
