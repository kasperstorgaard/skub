// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * Possibility growth counted in canonical, irreducible solutions.
 *
 *   bun run scripts/study/canonical-prototype.ts [--nodes=300000] [--only=p:heino]
 */
import { createHash } from "node:crypto";

import { resolveMoves } from "../../src/game/board.ts";
import { decodeMoves, encodeMoves } from "../../src/game/strings.ts";
import { flag } from "../lib/solve-boards.ts";
import { countSolutions } from "./canonical.ts";
import { largestRise, measureGrowth, sustained } from "./growth.ts";
import { loadPool, type PoolBoard, solvePool } from "./pool.ts";

const NAMED = [
  "p:dylan",
  "p:pelle",
  "c:candidate-20-m",
  "p:olav",
  "c:else-m",
  "p:mathilde",
  "p:asbjorn",
  "p:heino",
  "p:magne",
  "p:manfred",
  "c:candidate-12",
];
const PER_FAMILY = { plain: 5, holes: 4, portals: 4 };
// Shorter budgets than 2r, to see what a tractable measure would say.
const SLACKS = [2, 4];

const stateCap = Number(flag("--cap=") ?? 4_000_000);
const nodes = Number(flag("--nodes=") ?? 300_000);
const only = flag("--only=")?.split(",");
const hash = (ref: string) => createHash("sha1").update(ref).digest("hex");

const pool = loadPool().filter((b) => b.puzzle.board.pieces.length <= 8);
const others = pool
  .filter((b) => !NAMED.includes(b.ref))
  .toSorted((a, b) => hash(a.ref).localeCompare(hash(b.ref)));
const sample: PoolBoard[] = [
  ...NAMED.flatMap((ref) => pool.filter((b) => b.ref === ref)),
  ...Object.entries(PER_FAMILY).flatMap(([family, size]) =>
    others.filter((b) => b.family === family).slice(0, size),
  ),
].filter((b) => !only || only.includes(b.ref));

const solved = await solvePool(sample);

const describe = (
  s: ReturnType<typeof sustained>,
  rise: ReturnType<typeof largestRise>,
) =>
  s
    ? `min ${s.minRate.toFixed(3)} at k=${s.minAt}, mean ${s.meanRate.toFixed(3)} (${s.positions} positions), biggest jump ${rise ? `${rise.rise.toFixed(2)} at k=${rise.k}` : "-"}`
    : "no exact positions";

const summary: string[] = [];
for (const board of sample) {
  const result = solved.get(board.ref);
  if (!result) continue;
  const solution = decodeMoves(result.optimal[0]);
  const length = solution.length;
  const started = performance.now();
  const growth = measureGrowth(board.puzzle.board, solution, stateCap);

  const positions = growth.positions.map((p) => {
    const state = resolveMoves(board.puzzle.board, solution.slice(0, p.k));
    // Past what the state graph covers, distances can't be trusted.
    const covered = Math.min(2 * p.remaining, growth.complete - p.k);
    const found = countSolutions(state, covered, {
      distance: growth.distanceFrom,
      nodes,
      cap: 10_000,
    });
    const upTo = found.levels.at(-1);
    const completeTo = upTo?.length ?? 0;
    const at = (len: number) =>
      found.levels.find((level) => level.length === len);
    return {
      ...p,
      raw: p.walks,
      completeTo,
      capped: found.capped,
      full: completeTo === 2 * p.remaining,
      canonical: upTo?.canonical ?? 0,
      irreducible: upTo?.irreducible ?? 0,
      direct: upTo?.direct ?? 0,
      slack: SLACKS.map((s) => at(p.remaining + s)?.irreducible),
      directSlack: SLACKS.map((s) => at(p.remaining + s)?.direct),
      examples: found.irreducible,
    };
  });
  const seconds = (performance.now() - started) / 1000;

  const curve = (values: (number | undefined)[]) =>
    positions.map((p, i) => ({
      k: p.k,
      remaining: p.remaining,
      walks: values[i] ?? 0,
      live: 0,
      exact: values[i] !== undefined,
    }));
  const atFull = curve(
    positions.map((p) => (p.full ? p.irreducible : undefined)),
  );
  const atSlack = SLACKS.map((_, s) => curve(positions.map((p) => p.slack[s])));

  const directAt = [
    curve(positions.map((p) => (p.full ? p.direct : undefined))),
    ...SLACKS.map((_, s) => curve(positions.map((p) => p.directSlack[s]))),
  ];

  const full = positions.filter((p) => p.full).length;
  const capped = positions.filter((p) => p.capped).length;
  const rates = [atFull, ...atSlack].map((c) => sustained(c, "walks"));

  console.log(
    `\n${board.ref}  ${board.family}  n=${length}  pieces ${board.puzzle.board.pieces.length}  |  ${seconds.toFixed(1)}s  state graph ${growth.states}${growth.capped ? " (capped)" : ""}  |  positions counted to 2r: ${full}/${length}, hit 10k: ${capped}`,
  );
  console.log(`2r      ${describe(rates[0], largestRise(atFull, "walks"))}`);
  SLACKS.forEach((slack, s) =>
    console.log(
      `r+${slack}     ${describe(rates[s + 1], largestRise(atSlack[s], "walks"))}`,
    ),
  );
  for (const [i, label] of ["2r", "r+2", "r+4"].entries()) {
    console.log(
      `${label.padEnd(8)}direct: ${describe(sustained(directAt[i], "walks"), largestRise(directAt[i], "walks"))}`,
    );
  }
  console.log(
    "    k   2r  done  log10 walks  canonical  irreducible     rate  irr<=r+2  irr<=r+4   direct  dir<=r+2  dir<=r+4",
  );
  for (const p of positions) {
    const cells = [
      p.k,
      2 * p.remaining,
      p.completeTo,
      Math.log10(p.raw).toFixed(2),
      p.canonical,
      `${p.irreducible}${p.capped ? "+" : p.full ? "" : "*"}`,
      p.full ? (Math.log10(p.irreducible) / p.remaining).toFixed(3) : "-",
      p.slack[0] ?? "-",
      p.slack[1] ?? "-",
      `${p.direct}${p.capped ? "+" : p.full ? "" : "*"}`,
      p.directSlack[0] ?? "-",
      p.directSlack[1] ?? "-",
    ];
    const widths = [5, 5, 6, 13, 11, 13, 9, 10, 10, 9, 10, 10];
    console.log(cells.map((c, i) => String(c).padStart(widths[i])).join(""));
  }

  // What else gets through on a board that looks railroaded.
  const extras = positions[0].examples
    .filter((moves) => moves.length > length)
    .slice(0, 3);
  console.log(`optimal[0]: ${result.optimal[0]}`);
  for (const moves of extras) {
    console.log(`  also irreducible (${moves.length}): ${encodeMoves(moves)}`);
  }

  summary.push(
    [
      board.ref.padEnd(22),
      String(length).padStart(3),
      String(board.puzzle.board.pieces.length).padStart(4),
      `${seconds.toFixed(0)}s`.padStart(6),
      `${full}/${length}`.padStart(7),
      String(capped).padStart(5),
      ...[...rates, ...directAt.map((c) => sustained(c, "walks"))].flatMap(
        (r) => [
          (r ? r.minRate.toFixed(2) : "-").padStart(7),
          (r ? r.meanRate.toFixed(2) : "-").padStart(5),
          `(${r?.positions ?? 0})`.padStart(5),
        ],
      ),
    ].join(""),
  );
}

console.log(
  "\nrates are min, mean (positions used): irreducible at 2r, r+2, r+4, then direct at the same three",
);
console.log("ref                     n pcs  time  to 2r  10k");
console.log(summary.join("\n"));
console.log(
  `\nnodes per position ${nodes}, state cap ${stateCap}; peak memory ${Math.round(process.resourceUsage().maxRSS / 1024)} MB`,
);
