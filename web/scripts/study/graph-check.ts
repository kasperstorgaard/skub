// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * The dependency graph against brute force: its order must match the pairs
 * that hold in every valid order (`reorder-report.ts` writes those).
 *
 *   bun scripts/study/graph-check.ts
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { parseCandidate } from "../../src/game/candidates.ts";
import { decodeMoves } from "../../src/game/strings.ts";
import { CORPUS_ROOT, SCORING_DIR } from "../lib/solve-boards.ts";
import { dependencyGraph } from "./dependency.ts";

type Route = {
  orders: number;
  alwaysBefore: [number, number][];
  exact: boolean;
};

const report: Record<string, Record<string, Route>> = JSON.parse(
  readFileSync(join(SCORING_DIR, "study", "reorder.json"), "utf8"),
);

/** Every pair the edges imply, as `from * size + to`. */
function closure(edges: { from: number; to: number }[], size: number) {
  const after = Array.from({ length: size }, () => new Set<number>());
  for (const { from, to } of edges) after[from].add(to);
  // Edges only run forward, so one backward pass closes them.
  for (let i = size - 1; i >= 0; i--) {
    for (const j of [...after[i]]) for (const k of after[j]) after[i].add(k);
  }
  return new Set(after.flatMap((set, i) => [...set].map((j) => i * size + j)));
}

let routes = 0;
let same = 0;
const loose: string[] = [];
const strict: string[] = [];

for (const [slug, byMoves] of Object.entries(report)) {
  const path = join(CORPUS_ROOT, "candidates", `${slug}.md`);
  const { board } = parseCandidate(readFileSync(path, "utf8"));

  for (const [moves, route] of Object.entries(byMoves)) {
    const decoded = decodeMoves(moves);
    const size = decoded.length;
    const graph = closure(dependencyGraph(board, decoded).edges, size);
    const brute = new Set(route.alwaysBefore.map(([i, j]) => i * size + j));
    const pair = (key: number) =>
      `${Math.floor(key / size) + 1}<${(key % size) + 1}`;
    const missing = [...brute].filter((key) => !graph.has(key)).map(pair);
    const extra = [...graph].filter((key) => !brute.has(key)).map(pair);

    routes++;
    if (!missing.length && !extra.length) same++;
    const note = `${slug} ${moves} (${route.orders} orders${route.exact ? "" : ", not exact"})`;
    if (missing.length) loose.push(`${note}: misses ${missing.join(" ")}`);
    if (extra.length) strict.push(`${note}: adds ${extra.join(" ")}`);
  }
}

console.log(`Routes: ${routes}, graph order equals brute force on ${same}`);
console.log(
  `\nGraph misses an order that always holds (would fold too much): ${loose.length}`,
);
for (const line of loose) console.log(`  ${line}`);
console.log(
  `\nGraph adds an order that doesn't always hold (folds too little): ${strict.length}`,
);
for (const line of strict) console.log(`  ${line}`);
