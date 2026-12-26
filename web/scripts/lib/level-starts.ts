// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
import { getStartLength } from "../../src/game/levels.ts";
import { encodeMoves } from "../../src/game/strings.ts";
import type { Move } from "../../src/game/types.ts";

export type StartKey = "mediumStart" | "easyStart";
type Starts = Partial<Record<StartKey, Move[]>>;

const KEYS: StartKey[] = ["mediumStart", "easyStart"];
const LEVEL_OF = { mediumStart: "medium", easyStart: "easy" } as const;

/** The start keys a puzzle of this length calls for: one per level below its own. */
export function expectedStartKeys(minMoves: number): StartKey[] {
  return KEYS.filter((key) => getStartLength(minMoves, LEVEL_OF[key]) > 0);
}

/** Whether the front matter already carries this key. */
function hasKey(frontMatter: string, key: StartKey): boolean {
  return new RegExp(`^${key}:`, "m").test(frontMatter);
}

/** The start keys the puzzle's front matter should have but doesn't. */
export function findMissingKeys(
  markdown: string,
  minMoves: number,
): StartKey[] {
  const frontMatter = markdown.split(/^---$/m)[1] ?? "";
  return expectedStartKeys(minMoves).filter((key) => !hasKey(frontMatter, key));
}

/** Adds each start the front matter lacks as a line before its closing `---`. */
export function addStarts(markdown: string, starts: Starts): string {
  const [, frontMatter = ""] = markdown.split(/^---$/m);
  const lines = KEYS.filter(
    (key) => starts[key] && !hasKey(frontMatter, key),
  ).map((key) => `${key}: ${encodeMoves(starts[key] ?? [])}\n`);
  if (lines.length === 0) return markdown;

  const close = markdown.indexOf("\n---", 3) + 1;
  return markdown.slice(0, close) + lines.join("") + markdown.slice(close);
}

/** What is wrong with a puzzle's starts: a level start missing, or one it doesn't call for. */
export function findStartProblems(
  puzzle: { minMoves: number } & Starts,
): string[] {
  const expected = expectedStartKeys(puzzle.minMoves);
  return KEYS.flatMap((key) => {
    const present = (puzzle[key]?.length ?? 0) > 0;
    const level = LEVEL_OF[key];
    if (expected.includes(key) && !present) return [`missing ${key}`];
    if (!expected.includes(key) && puzzle[key]) return [`extra ${key}`];
    const length = getStartLength(puzzle.minMoves, level);
    if (present && puzzle[key]?.length !== length) {
      return [`${key} has ${puzzle[key]?.length} moves, wants ${length}`];
    }
    return [];
  });
}
