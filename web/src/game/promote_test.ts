import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  buildManifest,
  buildPuzzle,
  getPromoteState,
  nextPuzzleNumber,
  pickName,
  promoteErrorHref,
  suggestName,
  takenSlugs,
  toManifestEntry,
} from "@/game/promote.ts";

test("takenSlugs - holds every corpus slug", () => {
  const result = takenSlugs(["erik", "hans"], [], "candidate-1");

  assertEquals(result, new Set(["erik", "hans"]));
});

test("takenSlugs - holds other families' bases, variants folded in", () => {
  const result = takenSlugs([], ["malene-b", "candidate-1"], "candidate-2");

  assertEquals(result, new Set(["malene", "candidate-1"]));
});

test("takenSlugs - leaves out the candidate's own family", () => {
  const result = takenSlugs([], ["erik", "erik-b"], "erik-b");

  assertEquals(result, new Set());
});

test("suggestName - offers the one pool name that isn't taken", () => {
  const result = suggestName(new Set(["erik", "hans"]), [
    "Erik",
    "Hans",
    "Malene",
  ]);

  assertEquals(result, "Malene");
});

test("nextPuzzleNumber - is one past the highest number", () => {
  const result = nextPuzzleNumber([
    { number: 3 },
    { number: 12 },
    { number: 7 },
  ]);

  assertEquals(result, 13);
});

test("nextPuzzleNumber - starts at 1 for an empty corpus", () => {
  const result = nextPuzzleNumber([]);

  assertEquals(result, 1);
});

test("nextPuzzleNumber - ignores unnumbered puzzles", () => {
  const result = nextPuzzleNumber([{ number: undefined }, { number: 4 }]);

  assertEquals(result, 5);
});

test("pickName - slugs a free name", () => {
  const result = pickName("Corner Turn", new Set());

  assertEquals(result, { name: "Corner Turn", slug: "corner-turn" });
});

test("pickName - trims what was typed", () => {
  const result = pickName("  Erik ", new Set());

  assertEquals(result, { name: "Erik", slug: "erik" });
});

test("pickName - refuses a name with no letters or numbers", () => {
  const result = pickName("!!!", new Set());

  assertEquals(result, { error: "empty", name: "!!!" });
});

test("pickName - refuses a missing name", () => {
  const result = pickName(null, new Set());

  assertEquals(result, { error: "empty", name: "" });
});

test("pickName - refuses a name whose slug is taken", () => {
  const result = pickName("Erik!", new Set(["erik"]));

  assertEquals(result, { error: "taken", name: "Erik!" });
});

test("getPromoteState - is closed without the param", () => {
  const result = getPromoteState(new URLSearchParams(), {
    needsName: true,
    suggestion: "Erik",
  });

  assertEquals(result, { open: false });
});

test("getPromoteState - is closed when the board already has a name", () => {
  const result = getPromoteState(new URLSearchParams("promote=1"), {
    needsName: false,
    suggestion: "",
  });

  assertEquals(result, { open: false });
});

test("getPromoteState - opens on the suggestion", () => {
  const result = getPromoteState(new URLSearchParams("promote=1"), {
    needsName: true,
    suggestion: "Erik",
  });

  assertEquals(result, { open: true, name: "Erik" });
});

test("getPromoteState - keeps what was typed and why it was refused", () => {
  const result = getPromoteState(
    new URLSearchParams("promote=1&error=taken&name=Hans"),
    {
      needsName: true,
      suggestion: "Erik",
    },
  );

  assertEquals(result, { open: true, name: "Hans", error: "taken" });
});

test("getPromoteState - drops an error it doesn't know", () => {
  const result = getPromoteState(new URLSearchParams("promote=1&error=boom"), {
    needsName: true,
    suggestion: "Erik",
  });

  assertEquals(result, { open: true, name: "Erik" });
});

test("promoteErrorHref - goes back to the form with the name and reason", () => {
  const result = promoteErrorHref("/candidates/candidate-1", {
    name: "A b",
    error: "taken",
  });

  assertEquals(
    result,
    "/candidates/candidate-1?promote=1&error=taken&name=A+b",
  );
});

test("buildPuzzle - ships under the chosen number, name and slug", () => {
  const board = { walls: [], pieces: [], holes: [], portals: [] };

  const result = buildPuzzle(
    { difficulty: "easy", minMoves: 2, board },
    {
      number: 9,
      name: "Erik",
      slug: "erik",
      createdAt: new Date("2026-12-23"),
    },
  );

  assertEquals(
    [result.number, result.name, result.slug, result.createdAt],
    [9, "Erik", "erik", new Date("2026-12-23")],
  );
});

test("buildPuzzle - carries the candidate's board, difficulty and move count", () => {
  const board = { walls: [], pieces: [], holes: [], portals: [] };

  const result = buildPuzzle(
    { difficulty: "hard", minMoves: 2, board },
    {
      number: 9,
      name: "Erik",
      slug: "erik",
      createdAt: new Date("2026-12-23"),
    },
  );

  assertEquals(
    [result.board, result.difficulty, result.minMoves],
    [board, "hard", 2],
  );
});

test("buildPuzzle - leaves a short puzzle without a Flash start", () => {
  const board = { walls: [], pieces: [], holes: [], portals: [] };

  const result = buildPuzzle(
    { difficulty: "easy", minMoves: 2, board },
    {
      number: 9,
      name: "Erik",
      slug: "erik",
      createdAt: new Date("2026-12-23"),
    },
  );

  assertEquals(result.flashStart, undefined);
});

test("buildPuzzle - cuts the easy start from a 9-move puzzle's solution", () => {
  const result = buildPuzzle(
    {
      difficulty: "hard",
      minMoves: 9,
      board: {
        destination: { x: 3, y: 4 },
        pieces: [
          { x: 4, y: 1, type: "blocker" },
          { x: 7, y: 2, type: "puck" },
          { x: 0, y: 4, type: "blocker" },
          { x: 3, y: 6, type: "blocker" },
        ],
        walls: [
          { x: 2, y: 0, orientation: "vertical" },
          { x: 6, y: 0, orientation: "vertical" },
          { x: 4, y: 2, orientation: "vertical" },
          { x: 2, y: 3, orientation: "vertical" },
          { x: 6, y: 3, orientation: "vertical" },
          { x: 4, y: 5, orientation: "vertical" },
          { x: 2, y: 6, orientation: "vertical" },
          { x: 6, y: 6, orientation: "vertical" },
        ],
        holes: [],
        portals: [],
      },
    },
    {
      number: 9,
      name: "Erik",
      slug: "erik",
      createdAt: new Date("2026-12-23"),
    },
  );

  assertEquals(result.easyStart?.length, 3);
});

test("toManifestEntry - keeps the index fields only", () => {
  const board = { walls: [], pieces: [], holes: [], portals: [] };
  const puzzle = {
    number: 4,
    slug: "erik",
    name: "Erik",
    createdAt: new Date("2026-12-23"),
    difficulty: "easy",
    minMoves: 2,
    board,
  } as const;

  const result = toManifestEntry(puzzle);

  assertEquals(Object.keys(result).toSorted(), [
    "createdAt",
    "difficulty",
    "hidden",
    "minMoves",
    "name",
    "number",
    "onboardingLevel",
    "slug",
  ]);
});

test("buildManifest - lists the newest number first", () => {
  const board = { walls: [], pieces: [], holes: [], portals: [] };
  const base = {
    name: "",
    createdAt: new Date(0),
    difficulty: "easy",
    minMoves: 1,
    board,
  } as const;

  const result = buildManifest([
    { ...base, slug: "a", number: 1 },
    { ...base, slug: "c", number: 3 },
    { ...base, slug: "b", number: 2 },
  ]);

  assertEquals(
    result.map((entry) => entry.slug),
    ["c", "b", "a"],
  );
});
