import { getStoredLevels } from "@/game/levels.ts";
import { configureLoader } from "@/game/loader.ts";
import { parsePuzzle } from "@/game/parser.ts";
import type { PuzzleManifestEntry } from "@/game/types.ts";
import { readAppEnvironment } from "@/server/read-env.ts";

// Inlined by Vite: `astro build` bundles the corpus into the Worker, and
// `astro dev` reloads when a puzzle file changes. The Worker reads no files.
const files = import.meta.glob("../../../deno/static/puzzles/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const puzzles: Record<string, string> = {};
const entries: PuzzleManifestEntry[] = [];
const storedLevels = new Map<string, ReturnType<typeof getStoredLevels>>();

for (const markdown of Object.values(files)) {
  const puzzle = parsePuzzle(markdown);
  puzzles[puzzle.slug] = markdown;
  storedLevels.set(puzzle.slug, getStoredLevels(puzzle));
  entries.push({
    number: puzzle.number,
    slug: puzzle.slug,
    name: puzzle.name,
    createdAt: puzzle.createdAt,
    difficulty: puzzle.difficulty,
    minMoves: puzzle.minMoves,
    onboardingLevel: puzzle.onboardingLevel,
    hidden: puzzle.hidden,
  });
}

const manifest = entries.toSorted((a, b) => (b.number ?? 0) - (a.number ?? 0));

configureLoader(
  { manifest, puzzles },
  { isDev: readAppEnvironment() === "development" },
);

/** The levels of a puzzle's solves stored without one. */
export function levelsOf(slug: string) {
  return storedLevels.get(slug)!;
}

// Pages read puzzles through here, so the loader is always configured first.
export * from "@/game/loader.ts";
