// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * Adds the missing `mediumStart` / `easyStart` to every puzzle in the corpus.
 * Additive and idempotent: an existing start is never touched, so rerun it
 * after any batch promoted through the Deno tool.
 *
 * Usage: bun run backfill:starts   (from web/)
 */

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { generateStarts } from "../src/game/levels.ts";
import { parsePuzzle } from "../src/game/parser.ts";
import { addStarts, findMissingKeys } from "./lib/level-starts.ts";

const DIR = join(import.meta.dir, "../../deno/static/puzzles");

let changed = 0;
const skipped: string[] = [];

for (const name of readdirSync(DIR).filter((file) => file.endsWith(".md"))) {
  const path = join(DIR, name);
  const markdown = readFileSync(path, "utf8");
  const puzzle = parsePuzzle(markdown);

  if (findMissingKeys(markdown, puzzle.minMoves).length === 0) continue;

  const starts = generateStarts(puzzle);
  if (!starts) {
    skipped.push(name);
    continue;
  }

  writeFileSync(path, addStarts(markdown, starts));
  changed++;
}

console.log(`${changed} puzzles got starts.`);
if (skipped.length > 0) {
  console.log(`Too crowded for the solver, give these starts by hand:`);
  for (const name of skipped) console.log(`  ${name}`);
}
