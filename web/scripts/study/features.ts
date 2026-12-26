// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * Puzzle-quality feature study: a per-board table under `scoring/study/`, the
 * distribution, and the extremes.
 *
 *   bun run scripts/study/features.ts [--feature=filler|filler-v1] [--concurrency=8]
 */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { formatPuzzle } from "../../src/game/formatter.ts";
import { deduplicateSolutions } from "../../src/game/scoring.ts";
import { decodeMoves, encodePosition } from "../../src/game/strings.ts";
import { flag } from "../lib/solve-boards.ts";
import {
  boardFiller,
  boardStopFiller,
  fillerMoves,
  fillerRuns,
  type ScoredMove,
  stopFillerMoves,
} from "./filler.ts";
import { loadPool, type PoolBoard, solvePool, STUDY_DIR } from "./pool.ts";
import type { Solved } from "./solve-worker.ts";

const ARROWS = { up: "↑", right: "→", down: "↓", left: "←" };

const feature = flag("--feature=") ?? "filler";
if (feature !== "filler" && feature !== "filler-v1") {
  throw new Error(`Unknown feature: ${feature}`);
}
const v1 = feature === "filler-v1";

// Boards to trace from v1 to v2.
const TRACED = ["p:dylan", "p:asbjorn", "c:else-m", "p:mathilde"];

/** `#C3↑C1 (filler: wall)`; v1 only counts the head and tail runs. */
function writeMoves(moves: ScoredMove[]) {
  const { head, tail } = fillerRuns(moves);

  return moves
    .map((move, i) => {
      const symbol = move.pieceType === "puck" ? "@" : "#";
      const path = `${symbol}${encodePosition(move.from)}${ARROWS[move.direction]}${encodePosition(move.to)}`;
      if (move.filler.length === 0) return path;

      const why = move.filler
        .map((reason) =>
          reason === "short"
            ? `${move.distance} cell${move.distance === 1 ? "" : "s"}`
            : reason,
        )
        .concat(!v1 && move.portalled ? ["portalled"] : [])
        .join(", ");
      const counted = !v1 || i < head || i >= moves.length - tail;
      const label = counted ? "filler" : "mid, not counted";
      return `${path} (${label}: ${why})`;
    })
    .join("  ");
}

const grid = (board: PoolBoard) =>
  formatPuzzle(board.puzzle).split("```")[1].trim();

const count = (moves: ScoredMove[]) =>
  moves.filter((move) => move.filler.length > 0).length;

/** One solution's filler as the chosen definition counts it. */
function solutionFiller(moves: ScoredMove[]) {
  if (!v1) return count(moves);
  const { head, tail } = fillerRuns(moves);
  return head + tail;
}

function measureFiller(board: PoolBoard, solved: Solved) {
  const solutions = solved.optimal.map(decodeMoves);
  const best = (v1 ? boardFiller : boardStopFiller)(
    board.puzzle.board,
    solutions,
  );
  const all = solutions.map((moves) =>
    (v1 ? fillerMoves : stopFillerMoves)(board.puzzle.board, moves),
  );

  return {
    ref: board.ref,
    family: board.family,
    minMoves: solved.minMoves,
    filler: best.filler,
    head: best.head,
    middle: count(best.moves) - best.head - best.tail,
    tail: best.tail,
    share: best.filler / solved.minMoves,
    effective: solved.minMoves - best.filler,
    worstFiller: Math.max(...all.map(solutionFiller)),
    lastAlwaysFiller: all.every((moves) => moves.at(-1)!.filler.length > 0),
    solutions: solved.optimal.length,
    distinctSolutions: deduplicateSolutions(solutions).length,
    capped: solved.optimalCapped,
    example: writeMoves(best.moves),
    moves: best.moves,
  };
}

type Row = ReturnType<typeof measureFiller>;

// Arbitrary but stable order within a tie, so names don't decide the extremes.
const shuffle = (ref: string) => createHash("sha1").update(ref).digest("hex");

const line = (cells: (string | number)[]) =>
  console.log(cells.map((cell) => String(cell).padStart(9)).join(""));

function printDistribution(rows: Row[]) {
  const families = ["plain", "holes", "portals"] as const;
  const values = [...new Set(rows.map((row) => row.filler))].toSorted(
    (a, b) => a - b,
  );
  console.log("\nBoards by filler count");
  line(["filler", ...families, "all", "share"]);
  for (const value of values) {
    const at = rows.filter((row) => row.filler === value);
    line([
      value,
      ...families.map((f) => at.filter((row) => row.family === f).length),
      at.length,
      `${((100 * at.length) / rows.length).toFixed(1)}%`,
    ]);
  }
  line([
    "all",
    ...families.map((f) => rows.filter((row) => row.family === f).length),
    rows.length,
    "",
  ]);
}

function printBoard(row: Row, board: PoolBoard, ties: number) {
  console.log(
    `${row.ref}  ${row.family}  minMoves ${row.minMoves}  filler ${row.filler} (head ${row.head}, ${v1 ? "" : `middle ${row.middle}, `}tail ${row.tail})  effective ${row.effective}`,
  );
  console.log(
    `optimal solutions ${row.solutions}${row.capped ? "+ (capped)" : ""}, distinct ${row.distinctSolutions}  |  boards tied on filler and share: ${ties}`,
  );
  console.log(grid(board));
  console.log(`${row.example}\n`);
}

function printExtremes(rows: Row[], pool: PoolBoard[]) {
  const ranked = rows.toSorted(
    (a, b) =>
      b.filler - a.filler ||
      b.share - a.share ||
      shuffle(a.ref).localeCompare(shuffle(b.ref)),
  );
  const top = ranked.slice(0, 4);
  const bottom = ranked.slice(-4).toReversed();
  const byRef = new Map(pool.map((board) => [board.ref, board]));

  for (const [title, list] of [
    ["TOP 4 (most filler)", top],
    ["BOTTOM 4 (least filler)", bottom],
  ] as const) {
    console.log(`\n=== ${title} ===\n`);
    for (const row of list) {
      const ties = rows.filter(
        (other) => other.filler === row.filler && other.share === row.share,
      ).length;
      printBoard(row, byRef.get(row.ref)!, ties);
    }
  }

  console.log("Compare");
  for (const [i, row] of top.entries()) {
    console.log(`/candidates/compare?a=${row.ref}&b=${bottom[i].ref}`);
  }
}

/** What drives the counted runs, to spot a criterion that misbehaves. */
function printDiagnostics(rows: Row[]) {
  const counts = { head: new Map(), tail: new Map() };
  let tailOnlyTarget = 0;

  for (const row of rows) {
    for (const [end, run] of [
      ["head", row.moves.slice(0, row.head)],
      ["tail", row.moves.slice(row.moves.length - row.tail)],
    ] as const) {
      for (const move of run) {
        const why = move.filler.join("+");
        counts[end].set(why, (counts[end].get(why) ?? 0) + 1);
      }
    }
    if (row.filler === 1 && row.tail === 1) tailOnlyTarget++;
  }

  console.log("\nDiagnostics");
  console.log("counted head moves by reason", Object.fromEntries(counts.head));
  console.log("counted tail moves by reason", Object.fromEntries(counts.tail));
  console.log(`boards whose only filler is the last move: ${tailOnlyTarget}`);
  console.log(
    `boards where another optimal ordering has more filler: ${rows.filter((row) => row.worstFiller > row.filler).length}`,
  );
  console.log(
    `boards at 0 that have an optimal solution with filler: ${rows.filter((row) => row.filler === 0 && row.worstFiller > 0).length}`,
  );
}

const percent = (n: number, of: number) =>
  `${n} (${((100 * n) / of).toFixed(1)}%)`;

function printStopDiagnostics(rows: Row[]) {
  const filler = rows.map((row) =>
    row.moves.filter((move) => move.filler.length > 0),
  );
  const moves = filler.flat();
  const lastFiller = rows.filter((row) => row.moves.at(-1)!.filler.length > 0);

  console.log("\nDiagnostics (chosen solution per board unless said)");
  console.log("filler moves by stop", {
    edge: moves.filter((move) => move.stop.type === "edge").length,
    wall: moves.filter((move) => move.stop.type === "wall").length,
  });
  console.log("filler moves by position", {
    head: rows.reduce((sum, row) => sum + row.head, 0),
    middle: rows.reduce((sum, row) => sum + row.middle, 0),
    tail: rows.reduce((sum, row) => sum + row.tail, 0),
  });
  const portals = rows.filter((row) => row.family === "portals");
  console.log(
    `portalled filler moves: ${percent(moves.filter((move) => move.portalled).length, moves.length)}, on ${filler.filter((list) => list.some((move) => move.portalled)).length} of ${portals.length} portal boards`,
  );
  console.log(
    `portalled moves, filler or not: ${rows.flatMap((row) => row.moves).filter((move) => move.portalled).length}`,
  );
  console.log(
    `boards whose last move is filler: ${percent(lastFiller.length, rows.length)}; in every optimal solution: ${percent(rows.filter((row) => row.lastAlwaysFiller).length, rows.length)}`,
  );
  console.log(
    `boards whose only filler is the last move: ${rows.filter((row) => row.filler === 1 && row.tail === 1).length}`,
  );
  console.log(
    `boards where another optimal solution has more filler: ${rows.filter((row) => row.worstFiller > row.filler).length}`,
  );
}

function printTraced(rows: Row[], pool: PoolBoard[], solved: Solved[]) {
  console.log("\nv1 -> v2");
  for (const ref of TRACED) {
    const row = rows.find((other) => other.ref === ref);
    const index = pool.findIndex((board) => board.ref === ref);
    if (!row) continue;
    const before = boardFiller(
      pool[index].puzzle.board,
      solved[index].optimal.map(decodeMoves),
    );
    const above = rows.filter(
      (other) =>
        other.filler > row.filler ||
        (other.filler === row.filler && other.share > row.share),
    ).length;
    const ties = rows.filter(
      (other) => other.filler === row.filler && other.share === row.share,
    ).length;
    console.log(
      `${ref}  filler ${before.filler} -> ${row.filler} of ${row.minMoves} moves (head ${row.head}, middle ${row.middle}, tail ${row.tail}); v2: ${above} boards rank above, ${ties} tied`,
    );
  }
}

const started = performance.now();
const pool = loadPool();
const solved = await solvePool(pool, {
  concurrency: Number(flag("--concurrency=") ?? 8),
});

const rows: Row[] = [];
const mismatched: string[] = [];
for (const board of pool) {
  const result = solved.get(board.ref);
  if (!result) continue;
  if (result.minMoves !== board.puzzle.minMoves) mismatched.push(board.ref);
  rows.push(measureFiller(board, result));
}

const out = join(STUDY_DIR, `${feature}.json`);
writeFileSync(
  out,
  JSON.stringify(
    // The replayed moves are dropped; `example` says the same readably.
    rows.map((row) => ({ ...row, moves: undefined })),
    null,
    1,
  ),
);

const all = [...solved.values()];
console.log(`\n${rows.length}/${pool.length} boards measured; table: ${out}`);
console.log(
  `optimal capped: ${all.filter((s) => s.optimalCapped).length}, optimal+1 capped: ${all.filter((s) => s.nearCapped).length}, optimal+1 not searched: ${all.filter((s) => !s.nearSearched).length}`,
);
console.log(
  `solver minMoves differs from file: ${mismatched.join(", ") || "none"}`,
);
printDistribution(rows);
if (v1) printDiagnostics(rows);
else printStopDiagnostics(rows);
printExtremes(rows, pool);
if (!v1) {
  printTraced(
    rows,
    pool,
    pool.map((board) => solved.get(board.ref)!),
  );
}
console.log(
  `\ntook ${Math.round((performance.now() - started) / 1000)}s (solve time summed: ${Math.round(all.reduce((sum, s) => sum + s.ms, 0) / 1000)}s)`,
);
