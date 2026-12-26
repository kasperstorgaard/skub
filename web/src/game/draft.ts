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

/** A copy of a puzzle to build on: renamed, dated now, and not yet solved. */
export function remixDraft<
  T extends Pick<Puzzle, "name" | "createdAt" | "minMoves">,
>(puzzle: T, now: number): T {
  return { ...puzzle, name: "Untitled", createdAt: new Date(now), minMoves: 0 };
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
