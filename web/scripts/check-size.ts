// oxlint-disable skub/use-hash-alias -- scripts/ is outside the #/ alias
/**
 * Checks the built client assets stay under their gzipped budgets (CSS: ≤ 16 KB
 * entry, ≤ 6 KB per theme; JS: ≤ 25 KB), and that every `var(--…)` in the CSS
 * and in UI source resolves to a declared custom property. Unresolved vars
 * fail silently in the browser.
 *
 * JS is measured as the total of all built client JS, not per page: pages are
 * SSR and have no island yet, so there is nothing to attribute per page.
 * Per-page measurement (home ≤ 25 KB, puzzle page ≤ 40 KB, lazy solver
 * excluded) arrives with the first island.
 *
 * Usage: bun run build && bun run check:size   (from web/)
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import {
  ENTRY_CSS_BUDGET_KB,
  findUnresolvedVars,
  gzippedKb,
  isEntryCss,
  JS_BUDGET_KB,
  THEME_CSS_BUDGET_KB,
} from "./lib/size-budget.ts";

const ASSETS_DIR = ".cloudflare/output/v1/workers/default/assets/_astro";
const SOURCE_DIR = "src";

function files(dir: string, ext: RegExp): string[] {
  return readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((name) => ext.test(name))
    .map((name) => join(dir, name));
}

let cssFiles: string[];
try {
  cssFiles = files(ASSETS_DIR, /\.css$/);
} catch {
  cssFiles = [];
}
let css = "";
let entryCss = "";
let overBudget = false;
for (const path of cssFiles) {
  const text = readFileSync(path, "utf8");
  css += text;
  const isEntry = isEntryCss(path);
  if (isEntry) entryCss += text;
  const kb = gzippedKb(text);
  const budget = isEntry ? ENTRY_CSS_BUDGET_KB : THEME_CSS_BUDGET_KB;
  if (kb > budget) {
    overBudget = true;
    console.error(
      `${path} is ${kb.toFixed(1)} KB gzipped, over the ${budget} KB budget.`,
    );
  }
}
if (!entryCss) {
  console.error(`No entry CSS in ${ASSETS_DIR}; run \`bun run build\` first.`);
  process.exit(1);
}

let jsKb = 0;
for (const path of files(ASSETS_DIR, /\.js$/)) {
  jsKb += gzippedKb(readFileSync(path));
}
if (jsKb > JS_BUDGET_KB) {
  overBudget = true;
  console.error(
    `Client JS is ${jsKb.toFixed(1)} KB gzipped, over the ${JS_BUDGET_KB} KB budget.`,
  );
}
if (overBudget) process.exit(1);

let source = "";
for (const path of files(SOURCE_DIR, /(?<!_test)\.(tsx?|astro)$/)) {
  source += readFileSync(path, "utf8");
}

const unresolved = findUnresolvedVars(css, source);
if (unresolved.length) {
  console.error("Unresolved CSS variables:");
  for (const name of unresolved) console.error(`  ${name}`);
  process.exit(1);
}
console.log(
  `Entry CSS is ${gzippedKb(entryCss).toFixed(1)} KB gzipped, client JS ${jsKb.toFixed(1)} KB; all CSS variables resolve.`,
);
