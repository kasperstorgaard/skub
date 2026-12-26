// Per-page client JS: a page loads its island's chunk, the renderer, and
// their static imports. Dynamic imports (the lazy solver) are not followed.

// Budgets in gzipped KB, keyed by page file under src/pages.
export const PAGE_JS_BUDGETS_KB: Record<string, number> = {
  "index.astro": 25,
  "puzzles/[slug].astro": 40,
  "puzzles/preview.astro": 40,
  "puzzles/offline.astro": 40,
  "puzzles/index.astro": 20,
  "puzzles/build.astro": 200, // the editor is a special case
  "puzzles/tutorial.astro": 30,
  "puzzles/[slug]/solutions/[solutionId].astro": 20,
};

export const RENDERER_ENTRY = "@astrojs/preact/client.js";

const DIRECTIVE_TAG =
  /<(\w+)\s[^>]*?\bclient:(?:load|idle|visible|media|only)\b/gs;

/** Import specifiers of the components a `.astro` source hydrates. */
export function findIslandImports(source: string): string[] {
  const names = [...source.matchAll(DIRECTIVE_TAG)].map(([, name]) => name);
  const specifiers: string[] = [];
  for (const [, clause, specifier] of source.matchAll(
    /\bimport\s+([^;]*?)\s+from\s+["']([^"']+)["']/g,
  )) {
    if (names.some((name) => new RegExp(`\\b${name}\\b`).test(clause))) {
      specifiers.push(specifier);
    }
  }
  return specifiers;
}

/** Source module -> built asset (`_astro/x.js`), from the server bundle's client manifest. */
export function parseClientManifest(entry: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const [, source, asset] of entry.matchAll(
    /"([^"]+)":"(_astro\/[^"]+\.js)"/g,
  )) {
    map.set(source, asset);
  }
  return map;
}

/** Sibling chunks a built module imports eagerly (`from"./x.js"`, `import"./x.js"`). A regex over minified output: it relies on the bundler's import shape. */
export function findStaticImports(js: string): string[] {
  return [
    ...js.matchAll(/(?:\bfrom|\bimport)\s*["']\.\/([^"']+\.js)["']/g),
  ].map(([, name]) => name);
}

/** Every chunk a page loads, starting from its entry assets. */
export function collectChunks(
  entries: string[],
  read: (asset: string) => string,
): string[] {
  const seen = new Set<string>();
  const visit = (asset: string) => {
    if (seen.has(asset)) return;
    seen.add(asset);
    for (const name of findStaticImports(read(asset))) visit(`_astro/${name}`);
  };
  for (const entry of entries) visit(entry);
  return [...seen];
}

/** The built asset for a source module; throws when the manifest lacks it. */
export function assetFor(manifest: Map<string, string>, key: string): string {
  const asset = manifest.get(key);
  if (!asset)
    throw new Error(`No built asset for ${key} in the client manifest.`);
  return asset;
}

/** Island sources the server bundle hydrates, to cross-check the source scan. */
export function findBuiltIslands(bundle: string): string[] {
  const paths = [...bundle.matchAll(/"client:component-path":\s*"([^"]+)"/g)];
  return [...new Set(paths.map(([, path]) => path))];
}

/** Built islands the source scan did not find: their pages would measure 0 KB. */
export function findMissedIslands(
  built: string[],
  scanned: string[],
): string[] {
  return built.filter((path) => !scanned.includes(path));
}
