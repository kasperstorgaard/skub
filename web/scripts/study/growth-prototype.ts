// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * Possibility growth on a handful of boards, to see what it costs.
 *
 *   bun run scripts/study/growth-prototype.ts [--cap=4000000]
 */
import { createHash } from "node:crypto";

import { decodeMoves } from "../../src/game/strings.ts";
import { flag } from "../lib/solve-boards.ts";
import { largestRise, measureGrowth, rate, sustained } from "./growth.ts";
import { loadPool, type PoolBoard, solvePool } from "./pool.ts";
import { notation } from "./print.ts";
import { stopEvents } from "./stop-events.ts";

const NAMED = [
  "p:dylan",
  "p:pelle",
  "c:candidate-20-m",
  "p:olav",
  "c:else-m",
  "p:mathilde",
  "p:asbjorn",
];
const PER_FAMILY = { plain: 5, holes: 4, portals: 4 };

const cap = Number(flag("--cap=") ?? 4_000_000);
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
];

const solved = await solvePool(sample);

const log = (value: number) =>
  value > 0 ? Math.log10(value).toFixed(2) : "-inf";
const rise = (best: ReturnType<typeof largestRise>) =>
  best ? `${best.rise.toFixed(2)} at k=${best.k}` : "none exact";
const held = (s: ReturnType<typeof sustained>) =>
  s
    ? `min ${s.minRate.toFixed(3)} at k=${s.minAt}, mean ${s.meanRate.toFixed(3)} (${s.positions} positions)`
    : "none exact";

const summary: string[] = [];
for (const board of sample) {
  const result = solved.get(board.ref);
  if (!result) continue;
  const solution = decodeMoves(result.optimal[0]);
  const started = performance.now();
  const growth = measureGrowth(board.puzzle.board, solution, cap);
  const seconds = (performance.now() - started) / 1000;
  const events = stopEvents(board.puzzle.board, solution);
  const walks = sustained(growth.positions, "walks");
  const exact = growth.positions.filter((p) => p.exact).length;

  if (growth.shortest !== result.minMoves) {
    console.log(
      `MISMATCH ${board.ref}: shortest ${growth.shortest}, solver ${result.minMoves}`,
    );
  }

  summary.push(
    [
      board.ref.padEnd(22),
      board.family.padEnd(8),
      String(solution.length).padStart(3),
      String(board.puzzle.board.pieces.length).padStart(3),
      `${seconds.toFixed(1)}s`.padStart(8),
      String(growth.states).padStart(9),
      (growth.capped ? "yes" : "no").padStart(5),
      `${exact}/${solution.length}`.padStart(6),
      (walks?.minRate.toFixed(3) ?? "-").padStart(8),
      (walks?.meanRate.toFixed(3) ?? "-").padStart(8),
      String(walks?.minAt ?? "-").padStart(4),
    ].join(""),
  );

  console.log(
    `\n${board.ref}  ${board.family}  n=${solution.length}  pieces ${board.puzzle.board.pieces.length}  |  ${seconds.toFixed(1)}s  states ${growth.states}  edges ${growth.edges}  ${growth.capped ? `CAPPED, complete to depth ${growth.complete}/${2 * solution.length}` : "complete"}`,
  );
  console.log(
    `growth walks ${rise(largestRise(growth.positions, "walks"))}; live ${rise(largestRise(growth.positions, "live"))}`,
  );
  console.log(`rate walks ${held(walks)}`);
  console.log(`rate live  ${held(sustained(growth.positions, "live"))}`);
  console.log(
    "    k  budget  log10 walks     rate       live     rate  move from here",
  );
  for (const p of growth.positions) {
    const e = events[p.k];
    console.log(
      `${String(p.k).padStart(5)}${String(2 * p.remaining).padStart(8)}${log(p.walks).padStart(13)}${rate(p, "walks").toFixed(3).padStart(9)}${String(p.live).padStart(11)}${rate(p, "live").toFixed(3).padStart(9)}  ${notation(e.pieceType, e.from, e.direction, e.to)}${p.exact ? "" : "  (lower bound)"}`,
    );
  }
}

console.log(
  "\nref                   family    n pcs    time   states  cap exact  minRate meanRate  at",
);
console.log(summary.join("\n"));
console.log(
  `\ncap ${cap} states; peak memory ${Math.round(process.resourceUsage().maxRSS / 1024)} MB`,
);
