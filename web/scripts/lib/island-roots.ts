/** Astro hydration directives: each one makes the tag an island root. */
const DIRECTIVE = /\sclient:(?:load|idle|visible|media|only)\b/g;

/** How many islands a `.astro` source asks to hydrate. */
export function countIslandRoots(source: string): number {
  return source.match(DIRECTIVE)?.length ?? 0;
}

/** The `.astro` files a source imports: layouts and components that may hold islands too. */
export function findAstroImports(source: string): string[] {
  return [...source.matchAll(/\bfrom\s+["']([^"']+\.astro)["']/g)].map(
    ([, path]) => path,
  );
}
