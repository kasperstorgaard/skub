// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/** Valid orders of every stored optimal route on the tagged candidates. */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { parseCandidate } from "../../src/game/candidates.ts";
import { decodeMoves } from "../../src/game/strings.ts";
import { CORPUS_ROOT, SCORING_DIR } from "../lib/solve-boards.ts";
import { alwaysBefore, linearExtensions, validOrders } from "./reorder.ts";

const CAP = 200_000;
const MAX_PIECES = 8;
const DIR = join(CORPUS_ROOT, "candidates");
const OUT_DIR = join(SCORING_DIR, "study");

type Route = {
  moves: number;
  orders: number;
  capped: boolean;
  alwaysBefore: [number, number][];
  exact: boolean;
};

const started = performance.now();
const report: Record<string, Record<string, Route>> = {};
const skipped: string[] = [];
const unplayable: string[] = [];
const capped: string[] = [];
const inexact: string[] = [];
const counts = new Map<number, number>();

for (const name of readdirSync(DIR).toSorted()) {
  if (!name.endsWith(".md")) continue;
  const candidate = parseCandidate(readFileSync(join(DIR, name), "utf8"));
  if (!candidate.solutionTags) continue;
  const { slug, board, scoring } = candidate;
  if (board.pieces.length > MAX_PIECES) {
    skipped.push(slug);
    continue;
  }

  report[slug] = {};
  for (const { moves } of scoring?.solutions ?? []) {
    const decoded = decodeMoves(moves);
    const size = decoded.length;
    let valid;
    try {
      valid = validOrders(board, decoded, CAP);
    } catch {
      // The board was edited after its routes were stored.
      unplayable.push(`${slug} ${moves}`);
      continue;
    }
    const pairs = alwaysBefore(valid.orders, size);
    const count = valid.orders.length;
    // One past the count is enough to tell the two sets apart.
    const exact = linearExtensions(pairs, size, count + 1) === count;

    report[slug][moves] = {
      moves: size,
      orders: count,
      capped: valid.capped,
      alwaysBefore: pairs,
      exact,
    };
    if (valid.capped) capped.push(`${slug} ${moves}`);
    if (!exact) inexact.push(`${slug} ${moves} (${count} orders)`);
    counts.set(count, (counts.get(count) ?? 0) + 1);
  }
}

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(join(OUT_DIR, "reorder.json"), JSON.stringify(report));

const routes = [...counts.values()].reduce((sum, n) => sum + n, 0);
console.log(`Boards: ${Object.keys(report).length}`);
console.log(`Skipped, over ${MAX_PIECES} pieces: ${skipped.join(", ")}`);
console.log(`Routes: ${routes}`);
console.log(`Unplayable stored routes, left out: ${unplayable.length}`);
for (const route of unplayable) console.log(`  ${route}`);
console.log(`Capped at ${CAP}: ${capped.length}`);
for (const route of capped) console.log(`  ${route}`);
console.log(`Not exact: ${inexact.length}`);
for (const route of inexact) console.log(`  ${route}`);
console.log("Valid orders : routes");
for (const [orders, n] of [...counts].toSorted((a, b) => a[0] - b[0])) {
  console.log(`  ${orders}: ${n}`);
}
console.log(`${((performance.now() - started) / 1000).toFixed(1)}s`);
