// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/** Feature 2's table, distributions and extremes. */
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { decodeMoves } from "../../src/game/strings.ts";
import {
  firstChoice,
  measureOpenings,
  measureSteps,
  type Opening,
  type Step,
} from "./openings.ts";
import { type PoolBoard, STUDY_DIR } from "./pool.ts";
import { grid, line, notation, shuffle } from "./print.ts";
import type { Solved } from "./solve-worker.ts";
import { stopEvents } from "./stop-events.ts";

const FAMILIES = ["plain", "holes", "portals"] as const;
const TRACED = ["p:dylan", "p:pelle", "c:candidate-20-m", "p:olav"];
// A real decision is at most 1 good choice in this many; 4 and 2 test it.
const ONE_IN = 3;

const never = Number.POSITIVE_INFINITY;

function measure(board: PoolBoard, solved: Solved) {
  const solutions = solved.optimal.map(decodeMoves);
  const all = measureSteps(board.puzzle.board, solutions);
  const [steps] = all;
  const earliest = Math.min(...all.map((s) => firstChoice(s, ONE_IN) ?? never));
  return {
    steps,
    firstChoice: firstChoice(steps, ONE_IN),
    earliestChoice: earliest === never ? null : earliest,
    hardSteps: steps.filter((s) => s.good * ONE_IN <= s.choices).length,
    ref: board.ref,
    family: board.family,
    minMoves: solved.minMoves,
    board,
    solution: solutions[0],
    ...measureOpenings(board.puzzle.board, solutions),
  };
}

type Row = ReturnType<typeof measure>;

const describe = (row: Row, { pieceId, direction, move, slide }: Opening) => {
  const { type } = row.board.puzzle.board.pieces[pieceId];
  const note =
    slide.outcome === "dropped"
      ? " (into hole)"
      : slide.outcome === "looped"
        ? " (loops)"
        : "";
  return notation(type, move[0], direction, move[1]) + note;
};

const list = (row: Row, openings: Opening[]) =>
  openings
    .map((o) => `${describe(row, o)}${o.isOptimal ? " [optimal]" : ""}`)
    .join("  ") || "none";

// Most obvious start first: the latest real decision, then the widest opening.
const byObviousness = (a: Row, b: Row) =>
  // `|| 0` for two boards that never reach one.
  (b.firstChoice ?? never) - (a.firstChoice ?? never) || 0 || b.share - a.share;

const percent = (share: number) => `${(100 * share).toFixed(1)}%`;

function printDistribution(
  title: string,
  rows: Row[],
  buckets: [string, (row: Row) => boolean][],
) {
  console.log(`\n${title}`);
  line(["", ...FAMILIES, "all", "share"]);
  for (const [label, matches] of buckets) {
    const at = rows.filter(matches);
    line([
      label,
      ...FAMILIES.map((f) => at.filter((row) => row.family === f).length),
      at.length,
      percent(at.length / rows.length),
    ]);
  }
}

// Ten buckets, each holding its lower edge; the last holds 100% too.
const bucketOf = (row: Row) =>
  Math.min(
    9,
    Math.floor((10 * row.optimalOpenings.length) / row.openings.length),
  );

// Steps 1 to 6 one by one, then the tail.
const stepBuckets = (
  step: (row: Row) => number | null,
): [string, (row: Row) => boolean][] => [
  ...Array.from({ length: 6 }, (_, i): [string, (row: Row) => boolean] => [
    `step ${i + 1}`,
    (row) => step(row) === i + 1,
  ]),
  ["7+", (row) => (step(row) ?? 0) >= 7],
  ["never", (row) => step(row) === null],
];

function printDistributions(rows: Row[]) {
  for (const n of [ONE_IN, 4, 2]) {
    printDistribution(
      `Boards by firstChoice along optimal[0], share <= 1/${n}`,
      rows,
      stepBuckets((row) => firstChoice(row.steps, n)),
    );
  }
  printDistribution(
    `Boards by firstChoice, earliest of all optimal solutions, share <= 1/${ONE_IN}`,
    rows,
    stepBuckets((row) => row.earliestChoice),
  );
  printDistribution(
    `Boards by hardSteps along optimal[0], share <= 1/${ONE_IN}`,
    rows,
    [...new Set(rows.map((row) => row.hardSteps))]
      .toSorted((a, b) => a - b)
      .map((value) => [String(value), (row) => row.hardSteps === value]),
  );
  printDistribution(
    "Boards by share of openings that are optimal",
    rows,
    Array.from({ length: 10 }, (_, i) => [
      `${i * 10}-${i * 10 + 10}%`,
      (row: Row) => bucketOf(row) === i,
    ]),
  );
  printDistribution("Boards by naiveIsOptimal", rows, [
    ["true", (row) => row.naiveIsOptimal],
    ["false", (row) => !row.naiveIsOptimal && row.naive.length > 0],
    ["no naive", (row) => row.naive.length === 0],
  ]);
  printDistribution("Boards where the closest naive move is optimal", rows, [
    ["true", (row) => row.closestIsOptimal],
    ["false", (row) => !row.closestIsOptimal],
  ]);
  printDistribution("First move of optimal[0], by piece", rows, [
    ["puck", (row) => row.first.pieceType === "puck"],
    ["blocker", (row) => row.first.pieceType === "blocker"],
  ]);
  printDistribution(
    "First move of optimal[0], by stop",
    rows,
    [...new Set(rows.map((row) => row.first.stop.type))]
      .toSorted()
      .map((type) => [type, (row) => row.first.stop.type === type]),
  );
}

function printDiagnostics(rows: Row[]) {
  const openings = rows
    .map((row) => row.openings.length)
    .toSorted((a, b) => a - b);
  const count = (matches: (row: Row) => boolean) => rows.filter(matches).length;

  console.log("\nDiagnostics");
  console.log(
    `boards where an optimal solution reaches a decision before optimal[0] does: ${count((row) => row.earliestChoice !== row.firstChoice)}`,
  );
  console.log("along optimal[0], by step: a naive move exists / one is good");
  for (const i of [0, 1, 2, 3]) {
    const at = rows.flatMap((row) => row.steps[i] ?? []);
    const share = (n: number) => percent(n / at.length);
    console.log(
      `  step ${i + 1}: ${share(at.filter((s) => s.naive).length)} / ${share(at.filter((s) => s.naiveIsGood).length)}`,
    );
  }
  console.log("openings per board", {
    min: openings[0],
    median: openings[Math.floor(openings.length / 2)],
    max: openings.at(-1),
  });
  console.log(
    `boards with a single optimal opening: ${count((row) => row.optimalOpenings.length === 1)}`,
  );
  console.log(
    `boards where naiveIsOptimal but the closest naive move is not: ${count((row) => row.naiveIsOptimal && !row.closestIsOptimal)}`,
  );
  console.log(
    `boards with tied closest naive moves: ${count((row) => row.closest.length > 1)}`,
  );
  console.log(
    `boards with a hole-drop opening: ${count((row) => row.openings.some((o) => o.slide.outcome === "dropped"))}, a looping opening: ${count((row) => row.openings.some((o) => o.slide.outcome === "looped"))}, a portalled opening: ${count((row) => row.openings.some((o) => o.slide.segments.length > 1))}`,
  );
  console.log(
    `boards where two directions end on one cell (merged): ${count((row) => row.merged > 0)}`,
  );
}

/** `2) 3/12 naive-`: a naive move exists and none is good. */
const stepLine = (steps: Step[]) =>
  steps
    .map((s, i) => {
      const naive = s.naive ? ` naive${s.naiveIsGood ? "+" : "-"}` : "";
      return `${i + 1}) ${s.good}/${s.choices}${naive}`;
    })
    .join("  ");

const choiceAt = (step: number | null) => step ?? "never";

function printBoard(row: Row, ties: number) {
  const solution = stopEvents(row.board.puzzle.board, row.solution)
    .map((e) => notation(e.pieceType, e.from, e.direction, e.to))
    .join("  ");

  console.log(
    `${row.ref}  ${row.family}  minMoves ${row.minMoves}  openings ${row.openings.length}  optimal ${row.optimalOpenings.length}  share ${percent(row.share)}`,
  );
  console.log(
    `firstChoice ${choiceAt(row.firstChoice)} (earliest of all solutions: ${choiceAt(row.earliestChoice)})  hardSteps ${row.hardSteps}  |  boards tied on firstChoice and share: ${ties}`,
  );
  console.log(
    `naiveMoves ${row.naive.length}  naiveIsOptimal ${row.naiveIsOptimal}`,
  );
  console.log(grid(row.board));
  console.log(`naive: ${list(row, row.naive)}`);
  console.log(`naiveBest: ${list(row, row.closest)}`);
  console.log(
    `optimal first moves: ${row.optimalOpenings.map((o) => describe(row, o)).join("  ")}`,
  );
  console.log(
    `optimal[0] (first: ${row.first.pieceType}, stop ${row.first.stop.type}): ${solution}`,
  );
  console.log(`per step: ${stepLine(row.steps)}\n`);
}

const tiedWith = (rows: Row[], row: Row) =>
  rows.filter((other) => byObviousness(other, row) === 0).length;

function printExtremes(rows: Row[]) {
  const ranked = rows.toSorted(
    (a, b) =>
      byObviousness(a, b) || shuffle(a.ref).localeCompare(shuffle(b.ref)),
  );
  const top = ranked.slice(0, 4);
  const bottom = ranked.slice(-4).toReversed();

  for (const [title, boards] of [
    ["TOP 4 (most obvious start)", top],
    ["BOTTOM 4 (least obvious start)", bottom],
  ] as const) {
    console.log(`\n=== ${title} ===\n`);
    for (const row of boards) printBoard(row, tiedWith(rows, row));
  }

  console.log("Compare");
  for (const [i, row] of top.entries()) {
    console.log(`/candidates/compare?a=${row.ref}&b=${bottom[i].ref}`);
  }

  console.log("\nTraced (rank 1 is the most obvious)");
  for (const ref of TRACED) {
    const row = rows.find((other) => other.ref === ref);
    if (!row) continue;
    const above = rows.filter((other) => byObviousness(other, row) < 0).length;
    console.log(
      `${ref}  firstChoice ${choiceAt(row.firstChoice)} (earliest ${choiceAt(row.earliestChoice)})  hardSteps ${row.hardSteps}  steps 1-4 ${row.steps
        .slice(0, 4)
        .map((s) => `${s.good}/${s.choices}`)
        .join(
          " ",
        )}  share ${percent(row.share)} (${row.optimalOpenings.length}/${row.openings.length})  naiveMoves ${row.naive.length}  naiveIsOptimal ${row.naiveIsOptimal}  closestIsOptimal ${row.closestIsOptimal}  first ${row.first.pieceType}/${row.first.stop.type}  rank ${above + 1} of ${rows.length}, ${tiedWith(rows, row)} tied`,
    );
  }
}

export function reportOpenings(
  pool: PoolBoard[],
  solved: Map<PoolBoard["ref"], Solved>,
) {
  const rows = pool.flatMap((board) => {
    const result = solved.get(board.ref);
    return result ? [measure(board, result)] : [];
  });

  const out = join(STUDY_DIR, "openings.json");
  const table = rows.map((row) => ({
    ref: row.ref,
    family: row.family,
    minMoves: row.minMoves,
    openings: row.openings.length,
    optimalOpenings: row.optimalOpenings.length,
    share: row.share,
    naiveMoves: row.naive.length,
    naiveIsOptimal: row.naiveIsOptimal,
    closestIsOptimal: row.closestIsOptimal,
    firstPiece: row.first.pieceType,
    firstStop: row.first.stop.type,
    stepShares: row.steps.slice(0, 4).map((s) => s.good / s.choices),
    firstChoice: row.firstChoice,
    earliestChoice: row.earliestChoice,
    hardSteps: row.hardSteps,
  }));
  writeFileSync(out, JSON.stringify(table, null, 1));

  console.log(`\n${rows.length}/${pool.length} boards measured; table: ${out}`);
  printDistributions(rows);
  printDiagnostics(rows);
  printExtremes(rows);
}
