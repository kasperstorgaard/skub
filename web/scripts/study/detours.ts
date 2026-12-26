// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * Detour detection: how much each solution from the first positions of
 * `optimal[0]` overlaps the optimal ones. Log under `scoring/study/`.
 *
 *   bun run scripts/study/detours.ts [--nodes=300000] [--only=p:heino]
 *     > scoring/study/detours.log
 */
import { resolveMoves } from "../../src/game/board.ts";
import { decodeMoves } from "../../src/game/strings.ts";
import type { Board, Move } from "../../src/game/types.ts";
import { flag } from "../lib/solve-boards.ts";
import { countSolutions } from "./canonical.ts";
import { measureGrowth } from "./growth.ts";
import { distinct, moveKeys, overlap, type Side } from "./overlap.ts";
import { loadPool, solvePool } from "./pool.ts";
import { grid, notation, shuffle } from "./print.ts";
import { stopEvents } from "./stop-events.ts";

const SAMPLE = [
  "p:heino",
  "p:magne",
  "p:manfred",
  "c:candidate-12",
  "p:pelle",
  "p:dylan",
  "p:brian",
  "c:onni",
  "p:olav",
  "p:mathilde",
  "c:candidate-20-m",
  "c:else-m",
  "p:asbjorn",
];
const EXAMPLES = new Set(["p:dylan", "p:heino", "c:candidate-20-m"]);
const POSITIONS = 3;
const THRESHOLDS = [0.5, 0.66, 0.8];
const LIMITS = { states: 4_000_000, solutions: 10_000 };
const MEASURES = [
  { name: "move share", keys: "move", side: "share" },
  { name: "land share", keys: "landing", side: "share" },
  { name: "move cover", keys: "move", side: "cover" },
  { name: "land cover", keys: "landing", side: "cover" },
] as const satisfies {
  name: string;
  keys: "move" | "landing";
  side: Side;
}[];
/** Land cover: what the report leads with. */
const PRIMARY = 3;
const EXCESS = ["+0", "+1", "+2", "+3", "+4+"];

const nodes = Number(flag("--nodes=") ?? 300_000);
const only = flag("--only=")?.split(",");

type Found = {
  moves: Move[];
  irreducible: boolean;
  direct: boolean;
  keys: ReturnType<typeof moveKeys>;
};

function enumerate(
  state: Board,
  budget: number,
  distance: ReturnType<typeof measureGrowth>["distanceFrom"],
) {
  const solutions: Found[] = [];
  const found = countSolutions(state, budget, {
    distance,
    nodes,
    cap: LIMITS.solutions,
    onSolution: (moves, irreducible, direct) =>
      solutions.push({
        moves,
        irreducible,
        direct,
        keys: moveKeys(state, moves),
      }),
  });
  const last = found.levels.at(-1);
  return {
    solutions,
    completeTo: last?.length ?? 0,
    capped: found.capped || last?.length !== budget,
  };
}

/** Scores every solution against the optimal ones, by all measures. */
function score(solutions: Found[], shortest: number) {
  const optimal = solutions.filter((s) => s.moves.length === shortest);
  return solutions.map((solution) => ({
    ...solution,
    optimal: solution.moves.length === shortest,
    scores: MEASURES.map(({ keys, side }) =>
      overlap(
        solution.keys[keys],
        optimal.map((o) => o.keys[keys]),
        side,
      ),
    ),
  }));
}

type Scored = ReturnType<typeof score>[number];

const percent = (value: number) => `${Math.round(value * 100)}%`;
const row = (cells: (string | number)[], widths: number[]) =>
  cells.map((c, i) => String(c).padStart(widths[i] ?? widths.at(-1)!)).join("");

function histograms(solutions: Scored[]) {
  const longer = solutions.filter((s) => !s.optimal);
  console.log(
    `  overlap with optimal of the ${longer.length} longer solutions (bucket 0 = 0-9%, last includes 100%)`,
  );
  console.log(
    row(
      ["measure", ...Array.from({ length: 10 }, (_, i) => `${i * 10}%`)],
      [14, 7],
    ),
  );
  for (const [m, measure] of MEASURES.entries()) {
    const buckets = Array.from({ length: 10 }, () => 0);
    for (const s of longer) {
      buckets[Math.min(9, Math.floor(s.scores[m] * 10 + 1e-9))]++;
    }
    console.log(row([measure.name, ...buckets], [14, 7]));
  }
}

/** Counts by moves over the optimal, +4 and up together. */
function byExcess(solutions: Scored[], shortest: number) {
  const counts = EXCESS.map(() => 0);
  for (const s of solutions) {
    counts[Math.min(counts.length - 1, s.moves.length - shortest)]++;
  }
  return counts;
}

const WIDTHS = [16, 6, 7, 7, 7, 7, 7, 7, 9, 7, 7, 7, 7, 7, 10];

/** Distinct routes and the variations of them, per measure and threshold. */
function table(
  solutions: Scored[],
  shortest: number,
  measures: (typeof MEASURES)[number][],
) {
  console.log(
    row(
      [
        "",
        "",
        "distinct",
        "",
        "",
        "",
        "",
        "",
        "detours",
        "",
        "",
        "",
        "",
        "",
        "",
      ],
      WIDTHS,
    ),
  );
  console.log(
    row(
      ["measure", "max", ...EXCESS, "all", ...EXCESS, "all", "det:dist"],
      WIDTHS,
    ),
  );
  const total = byExcess(solutions, shortest);
  console.log(row(["no overlap rule", "", ...total, solutions.length], WIDTHS));
  // Compared with the optimal solutions only, every one of those counting.
  for (const [m, { name }] of MEASURES.entries()) {
    for (const threshold of THRESHOLDS) {
      const kept = solutions.filter(
        (s) => s.optimal || s.scores[m] <= threshold,
      );
      const counts = byExcess(kept, shortest);
      const detours = solutions.length - kept.length;
      console.log(
        row(
          [
            `opt ${name}`,
            percent(threshold),
            ...counts,
            kept.length,
            ...total.map((n, i) => n - counts[i]),
            detours,
            (detours / kept.length).toFixed(1),
          ],
          WIDTHS,
        ),
      );
    }
  }
  for (const { name, keys, side } of measures) {
    for (const threshold of THRESHOLDS) {
      const kept = distinct(
        solutions.map((s) => s.keys[keys]),
        threshold,
        side,
      );
      const routes = solutions.filter((_, i) => kept[i]);
      const counts = byExcess(routes, shortest);
      const detours = solutions.length - routes.length;
      console.log(
        row(
          [
            name,
            percent(threshold),
            ...counts,
            routes.length,
            ...total.map((n, i) => n - counts[i]),
            detours,
            (detours / routes.length).toFixed(1),
          ],
          WIDTHS,
        ),
      );
    }
  }
}

/** The solution's moves; `=` marks an optimal move, `~` only its landing. */
function writeMoves(state: Board, solution: Found, closest: Found) {
  const moves = [...closest.keys.move];
  const landings = [...closest.keys.landing];

  return stopEvents(state, solution.moves)
    .map((e, i) => {
      const exact = moves.indexOf(solution.keys.move[i]);
      const landed = landings.indexOf(solution.keys.landing[i]);
      let mark = "";
      if (exact >= 0) {
        mark = "=";
        moves[exact] = "";
      } else if (landed >= 0) mark = "~";
      if (landed >= 0) landings[landed] = "";
      return notation(e.pieceType, e.from, e.direction, e.to) + mark;
    })
    .join(" ");
}

/** Two highest, two lowest and two nearest the middle, by land cover. */
function examples(state: Board, solutions: Scored[], shortest: number) {
  const cover = 3;
  const longer = solutions.filter((s) => !s.optimal);
  const needed = longer.filter((s) => s.irreducible);
  // Too few without useless moves: show padded ones as well.
  const sorted = (needed.length < 6 ? longer : needed).toSorted(
    (a, b) =>
      b.scores[cover] - a.scores[cover] ||
      b.scores[1] - a.scores[1] ||
      shuffle(a.keys.move.join()).localeCompare(shuffle(b.keys.move.join())),
  );
  if (!sorted.length) return;

  const middle = (sorted[0].scores[cover] + sorted.at(-1)!.scores[cover]) / 2;
  const nearMiddle = sorted.toSorted(
    (a, b) =>
      Math.abs(a.scores[cover] - middle) - Math.abs(b.scores[cover] - middle),
  );
  const picked: Scored[] = [];
  const pick = (from: Scored[]) => {
    const full = picked.length + 2;
    // Skip near-copies of an example already shown, unless nothing else is left.
    for (const limit of [0.7, 1]) {
      for (const s of from) {
        if (picked.length === full) return;
        const close = picked.some(
          (p) =>
            p === s ||
            overlap(s.keys.landing, [p.keys.landing], "share") > limit,
        );
        if (!close) picked.push(s);
      }
    }
  };
  pick(sorted);
  pick(sorted.toReversed());
  pick(nearMiddle);

  const labels = ["HIGH", "HIGH", "LOW", "LOW", "MIDDLE", "MIDDLE"];
  for (const [i, s] of picked.entries()) {
    console.log(`\n  ${i + 1}. ${labels[i]}  ${describe(s, shortest)}`);
    print(state, s, closestOf(s, solutions, shortest));
  }
}

const describe = (s: Scored, shortest: number) =>
  `${s.moves.length} moves (+${s.moves.length - shortest}), direct: ${s.direct ? "yes" : "no"}${s.irreducible ? "" : " (has useless moves)"}\n     against optimal: ${MEASURES.map((m, j) => `${m.name} ${percent(s.scores[j])}`).join(", ")}`;

const closestOf = (s: Scored, solutions: Scored[], shortest: number) =>
  solutions
    .filter((o) => o.moves.length === shortest)
    .toSorted(
      (a, b) =>
        overlap(s.keys.landing, [b.keys.landing], "cover") -
        overlap(s.keys.landing, [a.keys.landing], "cover"),
    )[0];

function print(state: Board, solution: Found, other: Found) {
  console.log(`     sol: ${writeMoves(state, solution, other)}`);
  console.log(`     ref: ${writeMoves(state, other, other)}`);
}

/**
 * The first direct distinct route at +0 or +1 besides the first optimal, and
 * two near-optimal direct solutions that are only variations of an optimal one.
 */
function pairs(state: Board, solutions: Scored[], shortest: number) {
  const direct = solutions
    .filter((s) => s.direct)
    .toSorted((a, b) => a.moves.length - b.moves.length);
  const { keys, side } = MEASURES[PRIMARY];
  const kept = distinct(
    direct.map((s) => s.keys[keys]),
    0.5,
    side,
  );
  const routes = direct.filter((_, i) => kept[i]);
  const second = routes.slice(1).find((s) => s.moves.length <= shortest + 1);
  if (second) {
    console.log(
      `\n  DISTINCT PAIR (land cover <= 50%), overlap between them ${percent(overlap(second.keys.landing, [routes[0].keys.landing], "cover"))}\n     ${describe(second, shortest)}`,
    );
    print(state, second, routes[0]);
  } else console.log("\n  no distinct +0/+1 pair at 50%");

  const near = direct.filter(
    (s, i) =>
      !kept[i] &&
      s.moves.length > shortest &&
      s.moves.length <= shortest + 2 &&
      s.scores[PRIMARY] > 0.66,
  );
  console.log(
    `\n  NEAR-OPTIMAL DETOURS: ${near.length} direct at +1/+2 with land cover over 66%`,
  );
  for (const s of near.slice(0, 2)) {
    console.log(`\n     ${describe(s, shortest)}`);
    print(state, s, closestOf(s, solutions, shortest));
  }
}

const pool = loadPool().filter((b) => b.puzzle.board.pieces.length <= 8);
const sample = SAMPLE.filter((ref) => !only || only.includes(ref)).flatMap(
  (ref) => pool.filter((b) => b.ref === ref),
);
const solved = await solvePool(sample);
const started = performance.now();

for (const board of sample) {
  const result = solved.get(board.ref);
  if (!result) continue;
  const boardStarted = performance.now();
  const solution = decodeMoves(result.optimal[0]);
  const growth = measureGrowth(board.puzzle.board, solution, LIMITS.states);

  for (let k = 0; k < Math.min(POSITIONS, solution.length); k++) {
    const state = resolveMoves(board.puzzle.board, solution.slice(0, k));
    const shortest = solution.length - k;
    const budget = Math.min(2 * shortest, growth.complete - k);
    const run = enumerate(state, budget, growth.distanceFrom);
    const all = score(run.solutions, shortest);
    const irreducible = all.filter((s) => s.irreducible);
    const direct = all.filter((s) => s.direct);
    const optimal = all.filter((s) => s.optimal).length;

    console.log(
      `\n=== ${board.ref}  s_${k}  optimal ${shortest}, budget ${2 * shortest}  |  canonical ${all.length}, irreducible ${irreducible.length}, direct ${direct.length}, optimal ${optimal}  |  ${run.capped ? `CAPPED, complete to length ${run.completeTo}` : "complete"}`,
    );
    if (optimal === 0) {
      console.log("  search never reached the optimal length");
      continue;
    }
    if (k === 0) {
      console.log("\n  raw canonical set");
      histograms(all);
      console.log("\n  direct set");
      histograms(direct);
    }
    const sets =
      k === 0
        ? [
            { name: "raw", solutions: all },
            { name: "irreducible", solutions: irreducible },
            { name: "direct", solutions: direct },
          ]
        : [{ name: "direct", solutions: direct }];
    for (const set of sets) {
      console.log(`\n  ${set.name} set`);
      table(
        set.solutions,
        shortest,
        k === 0 ? [...MEASURES] : [MEASURES[PRIMARY]],
      );
    }
    if (k === 0 && EXAMPLES.has(board.ref)) {
      console.log(
        `\n--- examples ${board.ref} (= same move as the closest optimal, ~ same piece and landing)`,
      );
      console.log(grid(board));
      examples(state, all, shortest);
      pairs(state, all, shortest);
    }
  }
  console.log(
    `\n${board.ref}: ${((performance.now() - boardStarted) / 1000).toFixed(1)}s`,
  );
}

console.log(
  `\nnodes per position ${nodes}; total ${((performance.now() - started) / 1000).toFixed(0)}s, peak memory ${Math.round(process.resourceUsage().maxRSS / 1024)} MB`,
);
