// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * Checks every released puzzle has exactly the starts its `minMoves` calls
 * for: no level start missing, none extra. Run `bun run backfill:starts` to fix.
 * Presence and length only; the starts' being cut from an optimal solution
 * would take a solve per puzzle, and promote and the backfill generate them so.
 *
 * Usage: bun run check:starts   (from web/)
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parsePuzzle } from "../src/game/parser.ts";
import { findStartProblems } from "./lib/level-starts.ts";

const DIR = join(import.meta.dir, "../../deno/static/puzzles");
const names = readdirSync(DIR).filter((file) => file.endsWith(".md"));

let failed = false;
for (const name of names) {
  const puzzle = parsePuzzle(readFileSync(join(DIR, name), "utf8"));
  for (const problem of findStartProblems(puzzle)) {
    failed = true;
    console.error(`${name}: ${problem}`);
  }
}
if (failed) process.exit(1);
console.log(`${names.length} puzzles, every one has exactly its starts.`);
