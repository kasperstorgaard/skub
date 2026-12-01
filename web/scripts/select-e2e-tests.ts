// oxlint-disable skub/use-hash-alias -- scripts/ is outside the #/ alias
/**
 * Prints the e2e test files affected by this branch, space-separated.
 * Prints nothing when no e2e test is affected. Any failure exits non-zero.
 *
 * Usage: bun run select-e2e   (from web/)
 * Env:   DEPLOY_SHA - commit to compare (default HEAD)
 *        BASE_REF   - ref to diff against (default origin/main); set it to a
 *                     stacked PR's base branch, e.g. origin/feat/web-boot
 */

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

import {
  classifyFile,
  getBlastRadius,
  type ImportGraph,
} from "./lib/blast-radius.ts";

const ROOT = process.cwd();
const CODE = /\.(tsx?|jsx?|astro)$/;

// stdout is the file list; everything else goes to stderr
const log = (line: string) => console.error(line);

const WORKFLOW = ".github/workflows/web-verify.yml";
const CORPUS = "deno/static/puzzles/";

async function getChangedFiles(): Promise<string[]> {
  const sha = process.env.DEPLOY_SHA || "HEAD";
  const base = process.env.BASE_REF || "origin/main";
  const output =
    await Bun.$`git diff --name-only --no-renames -z ${base}...${sha}`.text();
  // This app's files (relative to web/), plus its own workflow and the corpus
  return output
    .split("\0")
    .filter(Boolean)
    .flatMap((file) =>
      file.startsWith("web/")
        ? [file.slice("web/".length)]
        : file === WORKFLOW || file.startsWith(CORPUS)
          ? [file]
          : [],
    );
}

function collectRoots(dir: string, roots: string[]): void {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      collectRoots(path, roots);
    } else if (CODE.test(entry.name)) {
      const isTest = entry.name.endsWith("_test.ts");
      const isE2e = path.startsWith("e2e/") || path.includes("/_e2e/");
      if (isE2e ? isTest : !isTest) roots.push(path);
    }
  }
}

/** Import specifiers of one file; .astro keeps frontmatter and <script> blocks. */
function scan(path: string): string[] {
  const source = readFileSync(join(ROOT, path), "utf8");
  let code = source;
  let loader: "ts" | "tsx" = path.endsWith("x") ? "tsx" : "ts";

  if (path.endsWith(".astro")) {
    loader = "ts";
    const parts: string[] = [];
    const fence = source.match(/^\s*---\r?\n([\s\S]*?)\r?\n---/);
    if (fence) parts.push(fence[1]);
    for (const script of source.matchAll(
      /<script[^>]*>([\s\S]*?)<\/script>/g,
    )) {
      parts.push(script[1]);
    }
    code = parts.join("\n");
  }

  return new Bun.Transpiler({ loader })
    .scanImports(code)
    .map((entry) => entry.path);
}

/** Repo-local file a specifier resolves to, or null (third-party, builtin). */
function resolveLocal(specifier: string, from: string): string | null {
  let resolved: string;
  try {
    resolved = Bun.resolveSync(specifier, join(ROOT, dirname(from)));
  } catch {
    return null;
  }
  if (resolved.includes("/node_modules/") || !resolved.startsWith(`${ROOT}/`)) {
    return null;
  }
  return relative(ROOT, resolved);
}

function buildGraph(roots: string[]): ImportGraph {
  const deps = new Map<string, string[]>();
  const depsOf = (file: string) => {
    let found = deps.get(file);
    if (!found) {
      found = CODE.test(file)
        ? scan(file).flatMap((spec) => resolveLocal(spec, file) ?? [])
        : [];
      deps.set(file, found);
    }
    return found;
  };

  const graph: ImportGraph = {};
  for (const root of roots) {
    const seen = new Set([root]);
    const queue = [root];
    while (queue.length > 0) {
      for (const next of depsOf(queue.pop() ?? "")) {
        if (seen.has(next)) continue;
        seen.add(next);
        queue.push(next);
      }
    }
    graph[root] = [...seen];
  }
  return graph;
}

const roots: string[] = [];
collectRoots("src/pages", roots);
collectRoots("e2e", roots);

// Deno's selector throws here; relaxed until the first e2e tests land
if (!roots.some((root) => root.endsWith("_test.ts"))) {
  log("No e2e test files yet, nothing to select");
  process.exit(0);
}

const [changedFiles, graph] = [await getChangedFiles(), buildGraph(roots)];

const LIST_LIMIT = 20;

// Only the files that explain the selection
const byOutcome = Object.groupBy(
  changedFiles,
  (file) => classifyFile(file) ?? "unclassified",
);
const listFiles = (files: string[]) => {
  for (const file of files.slice(0, LIST_LIMIT)) log(`  ${file}`);
  if (files.length > LIST_LIMIT) {
    log(`  +${files.length - LIST_LIMIT} more`);
  }
};

if (byOutcome.unclassified) {
  log("Unclassified, add to e2e/blast-radius.config.ts:");
  for (const file of byOutcome.unclassified) log(`  ${file}`);
} else if (byOutcome.full) {
  log("Running all e2e tests, because of:");
  listFiles(byOutcome.full);
} else {
  log(`Dependencies changed (${byOutcome.dep?.length ?? 0}):`);
  listFiles(byOutcome.dep ?? []);
  log(`${byOutcome.none?.length ?? 0} files run nothing`);
}

const files = getBlastRadius(changedFiles, graph);

log(`\nSelected e2e tests (${files.length}):`);
for (const file of files) log(`  ${file}`);

if (files.length > 0) console.log(files.join(" "));
