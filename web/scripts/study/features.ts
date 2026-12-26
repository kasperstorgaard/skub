// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * Puzzle-quality feature study: a per-board table under `scoring/study/`, the
 * distribution, and the extremes.
 *
 *   bun run scripts/study/features.ts --feature=filler [--concurrency=8]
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
  fillerMoves,
  fillerRuns,
  type ScoredMove,
} from "./filler.ts";
import { loadPool, type PoolBoard, solvePool, STUDY_DIR } from "./pool.ts";
import type { Solved } from "./solve-worker.ts";

const ARROWS = { up: "↑", right: "→", down: "↓", left: "←" };

/** `#C3↑C1 (filler: 2 cells)`; only the head and tail runs count. */
function writeMoves(moves: ScoredMove[]) {
  const { head, tail } = fillerRuns(moves);

  return moves
    .map((move, i) => {
      const symbol = move.pieceType === "puck" ? "@" : "#";
      const path = `${symbol}${encodePosition(move.from)}${ARROWS[move.direction]}${encodePosition(move.to)}`;
      if (move.filler.length === 0) return path;

      const why = move.filler
        .map((reason) =>
          reason === "forced"
            ? "forced"
            : `${move.distance} cell${move.distance === 1 ? "" : "s"}`,
        )
        .join(", ");
      const label =
        i < head || i >= moves.length - tail ? "filler" : "mid, not counted";
      return `${path} (${label}: ${why})`;
    })
    .join("  ");
}

const grid = (board: PoolBoard) =>
  formatPuzzle(board.puzzle).split("```")[1].trim();

function measureFiller(board: PoolBoard, solved: Solved) {
  const solutions = solved.optimal.map(decodeMoves);
  const best = boardFiller(board.puzzle.board, solutions);
  const worst = Math.max(
    ...solutions.map((moves) => {
      const { head, tail } = fillerRuns(fillerMoves(board.puzzle.board, moves));
      return head + tail;
    }),
  );

  return {
    ref: board.ref,
    family: board.family,
    minMoves: solved.minMoves,
    filler: best.filler,
    head: best.head,
    tail: best.tail,
    share: best.filler / solved.minMoves,
    // Filler anywhere in that solution, middle included.
    anywhere: best.moves.filter((move) => move.filler.length > 0).length,
    effective: solved.minMoves - best.filler,
    worstFiller: worst,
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
    `${row.ref}  ${row.family}  minMoves ${row.minMoves}  filler ${row.filler} (head ${row.head}, tail ${row.tail})  effective ${row.effective}`,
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

const feature = flag("--feature=") ?? "filler";
if (feature !== "filler") throw new Error(`Unknown feature: ${feature}`);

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
printDiagnostics(rows);
printExtremes(rows, pool);
console.log(
  `\ntook ${Math.round((performance.now() - started) / 1000)}s (solve time summed: ${Math.round(all.reduce((sum, s) => sum + s.ms, 0) / 1000)}s)`,
);
