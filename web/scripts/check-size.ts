// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * Checks the built client assets stay under their gzipped budgets (CSS: ≤ 16 KB
 * entry, ≤ 6 KB per theme), the service worker under 5 KB, and that every `var(--…)` in the CSS and in UI
 * source resolves to a declared custom property. Unresolved vars fail
 * silently in the browser.
 *
 * JS is measured per page (budgets in lib/page-js.ts): the island's chunk, the
 * renderer and their static imports, gzipped. Lazy chunks (the solver Worker,
 * which Vite emits as its own file) are never counted.
 *
 * Usage: bun run build && bun run check:size   (from web/)
 */

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

import { findAstroImports } from "./lib/island-roots.ts";
import {
  assetFor,
  collectChunks,
  findBuiltIslands,
  findIslandImports,
  findMissedIslands,
  PAGE_JS_BUDGETS_KB,
  parseClientManifest,
  RENDERER_ENTRY,
} from "./lib/page-js.ts";
import {
  ENTRY_CSS_BUDGET_KB,
  findUnresolvedVars,
  gzippedKb,
  isEntryCss,
  SERVICE_WORKER_BUDGET_KB,
  THEME_CSS_BUDGET_KB,
} from "./lib/size-budget.ts";

const OUTPUT_DIR = ".cloudflare/output/v1/workers/default";
const ASSETS_ROOT = `${OUTPUT_DIR}/assets`;
const ASSETS_DIR = `${ASSETS_ROOT}/_astro`;
const SERVER_ENTRY = `${OUTPUT_DIR}/bundle/entry.mjs`;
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

function resolve(from: string, path: string): string {
  return path.startsWith("@/")
    ? join(SOURCE_DIR, path.slice(2))
    : join(dirname(from), path);
}

// The islands a page hydrates, in itself and the .astro files it reaches
function islandsOf(page: string): string[] {
  const seen = new Set<string>();
  const islands: string[] = [];
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    const source = readFileSync(file, "utf8");
    for (const specifier of findIslandImports(source)) {
      islands.push(`@/${relative(SOURCE_DIR, resolve(file, specifier))}`);
    }
    for (const path of findAstroImports(source)) visit(resolve(file, path));
  };
  visit(page);
  return islands;
}

const manifest = parseClientManifest(readFileSync(SERVER_ENTRY, "utf8"));
const pagesDir = join(SOURCE_DIR, "pages");
const pageFiles = readdirSync(pagesDir, { recursive: true, encoding: "utf8" })
  .filter((name) => name.endsWith(".astro") && !name.includes("_e2e"))
  .toSorted();
const pageJs: string[] = [];
const scanned: string[] = [];
for (const name of pageFiles) {
  const entries: string[] = [];
  const islands = islandsOf(join(pagesDir, name));
  if (islands.length) {
    for (const key of [RENDERER_ENTRY, ...islands]) {
      entries.push(assetFor(manifest, key));
    }
  }
  scanned.push(...islands);
  const chunks = collectChunks(entries, (asset) =>
    readFileSync(join(ASSETS_ROOT, asset), "utf8"),
  );
  let kb = 0;
  for (const asset of chunks) {
    kb += gzippedKb(readFileSync(join(ASSETS_ROOT, asset)));
  }
  pageJs.push(`${name} ${kb.toFixed(1)} KB`);

  const budget = PAGE_JS_BUDGETS_KB[name];
  if (budget === undefined && kb > 0) {
    overBudget = true;
    console.error(
      `${name} loads ${kb.toFixed(1)} KB JS but has no budget in lib/page-js.ts.`,
    );
  } else if (budget !== undefined && kb > budget) {
    overBudget = true;
    console.error(
      `${name} loads ${kb.toFixed(1)} KB JS gzipped, over the ${budget} KB budget.`,
    );
  }
}
// The server bundle lists every island it hydrates; a scan miss would pass as 0 KB
let bundle = "";
for (const path of files(`${OUTPUT_DIR}/bundle`, /\.mjs$/)) {
  bundle += readFileSync(path, "utf8");
}
const missed = findMissedIslands(findBuiltIslands(bundle), scanned);
if (missed.length) {
  console.error(
    `Islands built but not found on any page, so unmeasured: ${missed.join(", ")}`,
  );
  overBudget = true;
}
const workerKb = gzippedKb(readFileSync(join(ASSETS_ROOT, "sw.js")));
if (workerKb > SERVICE_WORKER_BUDGET_KB) {
  overBudget = true;
  console.error(
    `sw.js is ${workerKb.toFixed(1)} KB gzipped, over the ${SERVICE_WORKER_BUDGET_KB} KB budget.`,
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
  `Entry CSS is ${gzippedKb(entryCss).toFixed(1)} KB gzipped; sw.js ${workerKb.toFixed(1)} KB; page JS: ${pageJs.join(", ")}; all CSS variables resolve.`,
);
