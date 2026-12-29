import { gzipSync } from "node:zlib";

export const ENTRY_CSS_BUDGET_KB = 16;
// One theme file is linked per page, on top of the entry stylesheet.
export const THEME_CSS_BUDGET_KB = 6;
// The built /sw.js, its inlined asset list included.
export const SERVICE_WORKER_BUDGET_KB = 5;

export function gzippedKb(text: string | Uint8Array): number {
  return gzipSync(text).length / 1024;
}

/** Astro hashes asset names (`index.DlDiAXv5.css`); the entry is the `index` chunk, or the `layout` (`styles`, once its URL is imported) chunk once pages share it. */
export function isEntryCss(path: string): boolean {
  return /(^|\/)(index|layout|styles)\.[\w-]+\.css$/.test(path);
}

export function findUnresolvedVars(css: string, source: string): string[] {
  const declared = new Set<string>();
  for (const [, name, value] of css.matchAll(/(--[\w-]+)\s*:([^;}]*)/g)) {
    // `--x: var(--x)` is a cycle, not a definition
    if (value.trim() !== `var(${name})`) declared.add(name);
  }
  for (const [, name] of css.matchAll(/@property\s+(--[\w-]+)/g)) {
    declared.add(name);
  }
  // Inline style keys and setProperty calls
  for (const [, name] of source.matchAll(/["'`](--[\w-]+)["'`]/g)) {
    declared.add(name);
  }

  const unresolved = new Set<string>();
  for (const text of [css, source]) {
    // A fallback, `var(--x, …)`, means the author expects it to be unset
    for (const [, name] of text.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)) {
      if (name.startsWith("--_")) continue;
      if (!declared.has(name)) unresolved.add(name);
    }
  }
  return [...unresolved].toSorted();
}
