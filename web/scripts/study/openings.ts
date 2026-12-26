// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * Feature 2: no obvious opening. How many moves keep a solution optimal, first
 * at the start and then step by step, and whether pushing the puck towards the
 * target is one of them.
 */
import { encodeBoard, resolveMoves } from "../../src/game/board.ts";
import { encodeMove } from "../../src/game/strings.ts";
import type { Move, Position } from "../../src/game/types.ts";
import {
  type LegalMove,
  legalMoves,
  stopEvents,
  type StudyBoard,
} from "./stop-events.ts";

const manhattan = (a: Position, b: Position) =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// Two directions can end on one cell through a portal: one choice.
const distinctMoves = (board: StudyBoard) => [
  ...new Map(legalMoves(board).map((m) => [encodeMove(m.move), m])).values(),
];

// A puck that falls in a hole or circles forever doesn't end anywhere.
const isNaive = (
  board: StudyBoard,
  destination: Position,
  { pieceId, move, slide }: LegalMove,
) =>
  board.pieces[pieceId].type === "puck" &&
  slide.outcome === "stopped" &&
  manhattan(slide.target, destination) < manhattan(move[0], destination);

export type Opening = LegalMove & { isOptimal: boolean };

/** `optimal` is every optimal solution, in the solver's order. */
export function measureOpenings(board: StudyBoard, optimal: Move[][]) {
  const destination = board.destination!;
  const optimalKeys = new Set(optimal.map(([first]) => encodeMove(first)));

  const openings: Opening[] = distinctMoves(board).map((move) =>
    Object.assign(move, { isOptimal: optimalKeys.has(encodeMove(move.move)) }),
  );

  const naive = openings.filter((move) => isNaive(board, destination, move));
  const nearest = Math.min(
    ...naive.map(({ slide }) => manhattan(slide.target, destination)),
  );
  const closest = naive.filter(
    ({ slide }) => manhattan(slide.target, destination) === nearest,
  );
  const optimalOpenings = openings.filter((opening) => opening.isOptimal);

  return {
    openings,
    optimalOpenings,
    share: optimalOpenings.length / openings.length,
    naive,
    naiveIsOptimal: naive.some((opening) => opening.isOptimal),
    /** The naive moves ending nearest the target; several on a tie. */
    closest,
    closestIsOptimal: closest.some((opening) => opening.isOptimal),
    first: stopEvents(board, [optimal[0][0]])[0],
    merged: legalMoves(board).length - openings.length,
  };
}

export type Step = {
  /** Legal moves, bar the one that puts the last piece moved back. */
  choices: number;
  /** Those that reach a state an optimal solution passes through next. */
  good: number;
  naive: boolean;
  naiveIsGood: boolean;
};

// Blockers are interchangeable, as they are to the solver.
const stateKey = (board: StudyBoard) => encodeBoard(board).join(",");

// The states one move away, by move.
const expand = (state: StudyBoard) =>
  new Map(
    distinctMoves(state).map((legal) => {
      const next = resolveMoves(state, [legal.move]);
      return [
        encodeMove(legal.move),
        { next, key: stateKey(next), legal },
      ] as const;
    }),
  );

/** The decision at every step of every optimal solution. */
export function measureSteps(board: StudyBoard, optimal: Move[][]): Step[][] {
  const destination = board.destination!;
  const expanded = new Map<string, ReturnType<typeof expand>>();

  const childrenOf = (state: StudyBoard, key: string) => {
    let children = expanded.get(key);
    if (!children) expanded.set(key, (children = expand(state)));
    return children;
  };

  // Walk every solution once to learn which states sit at which depth.
  const depths: Set<string>[] = [];
  const paths = optimal.map((moves) => {
    let state = board;
    let key = stateKey(board);
    return moves.map((move, depth) => {
      const before = state;
      const children = childrenOf(state, key);
      const child = children.get(encodeMove(move))!;
      (depths[depth] ??= new Set()).add(child.key);
      ({ next: state, key } = child);
      return { children, move, state: before };
    });
  });

  return paths.map((path) =>
    path.map(({ children, state }, depth) => {
      const previous = path[depth - 1]?.move;
      const undo = previous && encodeMove([previous[1], previous[0]]);
      const choices = [...children].filter(([move]) => move !== undo);
      const isGood = (child: { key: string; legal: LegalMove }) =>
        child.legal.slide.outcome !== "looped" && depths[depth].has(child.key);
      const naive = choices.filter(([, child]) =>
        isNaive(state, destination, child.legal),
      );

      return {
        choices: choices.length,
        good: choices.filter(([, child]) => isGood(child)).length,
        naive: naive.length > 0,
        naiveIsGood: naive.some(([, child]) => isGood(child)),
      };
    }),
  );
}

/** The first step (1-based) where at most 1 choice in `n` is good. */
export function firstChoice(
  steps: Pick<Step, "choices" | "good">[],
  n: number,
): number | null {
  const index = steps.findIndex((step) => step.good * n <= step.choices);
  return index === -1 ? null : index + 1;
}
