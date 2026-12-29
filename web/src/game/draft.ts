import type { Puzzle } from "@/game/types.ts";

/** A blank board: no puck and no destination yet, and no name. */
export function newPuzzleDraft(now: number): Puzzle {
  return {
    number: 0,
    name: "",
    slug: "",
    createdAt: new Date(now),
    difficulty: "medium",
    minMoves: 0,
    board: {
      destination: undefined,
      pieces: [],
      walls: [],
      holes: [],
      portals: [],
    },
  };
}

/** A copy of a puzzle to build on: dated now, not yet solved, and renamed unless in dev. */
export function remixDraft<
  T extends Pick<Puzzle, "name" | "createdAt" | "minMoves">,
>(puzzle: T, now: number, options: { isDev: boolean }): T {
  const name = options.isDev ? puzzle.name : "Untitled";
  return { ...puzzle, name, createdAt: new Date(now), minMoves: 0 };
}

/** A name's url-safe form: lowercase words joined by dashes. */
export function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
