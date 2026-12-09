import { gzipSync } from "node:zlib";

export const ENTRY_CSS_BUDGET_KB = 16;
// One theme file is linked per page, on top of the entry stylesheet.
export const THEME_CSS_BUDGET_KB = 6;
// Home budget; the puzzle page gets 40 KB once it exists (see check-size.ts).
export const JS_BUDGET_KB = 25;

// Set at runtime by components not yet ported (inline style keys in deno/);
// allowed by design, drop each once its component's source declares it.
const RUNTIME_SET = new Set(["--delay", "--fly-x", "--fly-y"]);

// Grandfathered: unresolved before this check existed. Only shrinks.
const GRANDFATHERED = new Set(["--size-fluid-0"]);

export function gzippedKb(text: string | Uint8Array): number {
  return gzipSync(text).length / 1024;
}

/** Astro hashes asset names (`index.DlDiAXv5.css`); the entry is the `index` chunk, or the `layout` chunk once pages share it. */
export function isEntryCss(path: string): boolean {
  return /(^|\/)(index|layout)\.[\w-]+\.css$/.test(path);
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
      if (
        name.startsWith("--_") ||
        RUNTIME_SET.has(name) ||
        GRANDFATHERED.has(name)
      )
        continue;
      if (!declared.has(name)) unresolved.add(name);
    }
  }
  return [...unresolved].toSorted();
}
