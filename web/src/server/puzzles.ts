import { getTodaysPuzzleNumber } from "@/game/date.ts";
import { getLevel, type Level } from "@/game/levels.ts";
import { configureLoader, getPuzzle } from "@/game/loader.ts";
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
const authoredLevels = new Map<string, Level>();

for (const markdown of Object.values(files)) {
  const puzzle = parsePuzzle(markdown);
  puzzles[puzzle.slug] = markdown;
  authoredLevels.set(puzzle.slug, getLevel(puzzle.minMoves));
  entries.push({
    number: puzzle.number,
    slug: puzzle.slug,
    name: puzzle.name,
    createdAt: puzzle.createdAt,
    minMoves: puzzle.minMoves,
    onboardingLevel: puzzle.onboardingLevel,
    hidden: puzzle.hidden,
  });
}

const manifest = entries.toSorted((a, b) => (b.number ?? 0) - (a.number ?? 0));

const isDev = readAppEnvironment() === "development";

configureLoader({ manifest, puzzles }, { isDev });

/** The level of a puzzle's solves stored without one: its authored level. */
export function authoredLevelOf(slug: string): Level {
  return authoredLevels.get(slug)!;
}

/** A released puzzle, or any in dev; null otherwise. */
export async function getPlayablePuzzle(slug: string) {
  const puzzle = await getPuzzle(slug);
  const isUnreleased = (puzzle?.number ?? 0) > getTodaysPuzzleNumber();
  return isUnreleased && !isDev ? null : puzzle;
}

// Pages read puzzles through here, so the loader is always configured first.
export * from "@/game/loader.ts";
