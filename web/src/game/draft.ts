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

/** A name's url-safe form: lowercase words joined by dashes. */
export function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
