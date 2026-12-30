// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/** A short list of opinions, each a small bonus or penalty on one solution. */
import { computeTrails } from "../../src/game/scoring.ts";
import type { Board, Move } from "../../src/game/types.ts";
import { dependencyGraph } from "./dependency.ts";
import type { StopEvent } from "./stop-events.ts";

/** Points per hit. */
export const WEIGHTS = {
  "bounce-off-puck": 1,
  portal: 0.5,
  "short-hops": -1,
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
const SMALL_AREA = 18;
const LARGE_AREA = 22;
const HOPS = 3;
const SHORT = 4;

// The nearest piece in contact; a portal hold is contact with the exit's piece.
const contact = ({ stop }: StopEvent) =>
  "pieceIds" in stop
    ? { id: stop.pieceIds[0], type: stop.type }
    : "pieceId" in stop
      ? { id: stop.pieceId, type: stop.pieceType }
      : null;

// Whether `HOPS` puck moves in a row each slide under `SHORT` squares.
const hasShortHops = (puck: StopEvent[]) =>
  puck.some(
    (_, i) =>
      i + HOPS <= puck.length &&
      puck.slice(i, i + HOPS).every((move) => move.distance < SHORT),
  );

export function ruleScore(board: Board, moves: Move[]) {
  const { nodes } = dependencyGraph(board, moves);
  const blockers = board.pieces.flatMap((piece, id) =>
    piece.type === "blocker" ? [id] : [],
  );
  const movesOf = (id: number) =>
    nodes.flatMap((node, i) => (node.pieceId === id ? [i] : []));

  const used = blockers.filter(
    (id) =>
      movesOf(id).length || nodes.some((node) => contact(node)?.id === id),
  );
  const puck = nodes.filter((node) => node.pieceType === "puck");
  const area = new Set(computeTrails(board, [moves])[0].map((cell) => cell.pos))
    .size;

  const hits: Record<Rule, number> = {
    "bounce-off-puck": nodes.filter(
      (node) => node.pieceType === "blocker" && contact(node)?.type === "puck",
    ).length,
    portal: Number(nodes.some((node) => node.portalled)),
    "short-hops": Number(hasShortHops(puck)),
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
