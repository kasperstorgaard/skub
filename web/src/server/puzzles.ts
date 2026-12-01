import { configureLoader } from "#/game/loader.ts";
import { parsePuzzle } from "#/game/parser.ts";
import { readEnv } from "#/server/read-env.ts";

// Bundled at build time; the Worker reads no files at runtime.
const files = import.meta.glob("../../../deno/static/puzzles/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const puzzles: Record<string, string> = {};
const manifest = Object.values(files)
  .map((markdown) => {
    const puzzle = parsePuzzle(markdown);
    puzzles[puzzle.slug] = markdown;
    return {
      number: puzzle.number,
      slug: puzzle.slug,
      name: puzzle.name,
      createdAt: puzzle.createdAt,
      difficulty: puzzle.difficulty,
      minMoves: puzzle.minMoves,
      onboardingLevel: puzzle.onboardingLevel,
      hidden: puzzle.hidden,
    };
  })
  .toSorted((a, b) => (b.number ?? 0) - (a.number ?? 0));

configureLoader(
  { manifest, puzzles },
  { isDev: readEnv().appEnvironment === "development" },
);

// Pages read puzzles through here, so the loader is always configured first.
export * from "#/game/loader.ts";
