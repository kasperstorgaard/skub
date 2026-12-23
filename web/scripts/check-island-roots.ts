// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * Checks every page has at most one island root (rule: one island root per
 * page, so shared signals live in one place). Counts the hydration directives
 * in a page and in the layouts and components it imports.
 *
 * Usage: bun run check:islands   (from web/)
 */

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { countIslandRoots, findAstroImports } from "./lib/island-roots.ts";

const SOURCE_DIR = "src";

function resolve(from: string, path: string): string {
  return path.startsWith("@/")
    ? join(SOURCE_DIR, path.slice(2))
    : join(dirname(from), path);
}

// The page and every .astro file it reaches, with their island roots
function rootsOf(page: string): { file: string; roots: number }[] {
  const seen = new Set<string>();
  const found: { file: string; roots: number }[] = [];
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    const source = readFileSync(file, "utf8");
    found.push({ file, roots: countIslandRoots(source) });
    for (const path of findAstroImports(source)) visit(resolve(file, path));
  };
  visit(page);
  return found;
}

// Dev-only authoring pages live beside src/pages, not in it
const pages = ["pages", "authoring"].flatMap((dir) =>
  readdirSync(join(SOURCE_DIR, dir), { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(".astro") && !name.includes("_e2e"))
    .map((name) => join(SOURCE_DIR, dir, name)),
);

let failed = false;
for (const page of pages) {
  const reached = rootsOf(page);
  const total = reached.reduce((sum, { roots }) => sum + roots, 0);
  if (total <= 1) continue;
  failed = true;
  const where = reached
    .filter(({ roots }) => roots > 0)
    .map(({ file, roots }) => `${file} (${roots})`)
    .join(", ");
  console.error(
    `${page} has ${total} island roots, at most 1 allowed: ${where}`,
  );
}
if (failed) process.exit(1);
console.log(`${pages.length} pages, none with more than one island root.`);
