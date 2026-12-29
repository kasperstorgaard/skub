import { assertEquals, assertThrows } from "@std/assert";
import { test } from "bun:test";

import {
  getSavedHref,
  getSolveErrorHref,
  getSolveForm,
  getSolveHref,
  getSolveMoves,
  getSolvePostHref,
  parseSolve,
} from "./solve.ts";
import type { Board, Move } from "@/game/types.ts";

test("getSolveForm carries the id", () => {
  const result = getSolveForm({ id: "abc", name: "Ada", moves: [] });

  assertEquals(result.get("id"), "abc");
});

test("getSolveForm carries the name", () => {
  const result = getSolveForm({ id: "abc", name: "Ada", moves: [] });

  assertEquals(result.get("name"), "Ada");
});

test("getSolveForm carries the moves as JSON", () => {
  const move: Move = [
    { x: 0, y: 0 },
    { x: 7, y: 0 },
  ];

  const result = getSolveForm({ id: "abc", name: "", moves: [move] });

  assertEquals(result.get("moves"), JSON.stringify([move]));
});

test("getSolvePostHref posts to the puzzle", () => {
  const result = getSolvePostHref({ slug: "x", flash: false, level: null });

  assertEquals(result, "/puzzles/x");
});

test("getSolvePostHref keeps the Flash variant", () => {
  const result = getSolvePostHref({ slug: "x", flash: true, level: null });

  assertEquals(result, "/puzzles/x?variant=flash");
});

test("parseSolve reads id, moves and name from the form", () => {
  const right: Move = [
    { x: 0, y: 0 },
    { x: 7, y: 0 },
  ];
  const down: Move = [
    { x: 7, y: 0 },
    { x: 7, y: 7 },
  ];
  const form = new FormData();
  form.set("id", "abc");
  form.set("name", "  Ada ");
  form.set("moves", JSON.stringify([right, down]));

  const result = parseSolve("x", form, new URL("https://skub.app/puzzles/x"));

  assertEquals(result, {
    slug: "x",
    id: "abc",
    name: "Ada",
    moves: [right, down],
    flash: false,
    level: null,
  });
});

test("parseSolve takes the variant from ?variant=flash", () => {
  const form = new FormData();
  form.set("id", "abc");
  form.set("moves", "[]");

  const result = parseSolve(
    "x",
    form,
    new URL("https://skub.app/puzzles/x?variant=flash"),
  );

  assertEquals(result.flash, true);
});

test("parseSolve leaves the name empty and cuts a long one", () => {
  const form = new FormData();
  form.set("id", "abc");
  form.set("name", "n".repeat(40));
  form.set("moves", "[]");

  const result = parseSolve("x", form, new URL("https://skub.app/puzzles/x"));

  assertEquals(result.name, "n".repeat(30));
});

test("parseSolve without a name gives an empty one", () => {
  const form = new FormData();
  form.set("id", "abc");
  form.set("moves", "[]");

  const result = parseSolve("x", form, new URL("https://skub.app/puzzles/x"));

  assertEquals(result.name, "");
});

test("parseSolve throws without an id", () => {
  const form = new FormData();
  form.set("moves", "[]");

  assertThrows(() =>
    parseSolve("x", form, new URL("https://skub.app/puzzles/x")),
  );
});

test("parseSolve throws on malformed moves", () => {
  const form = new FormData();
  form.set("id", "abc");
  form.set("moves", "nope");

  assertThrows(() =>
    parseSolve("x", form, new URL("https://skub.app/puzzles/x")),
  );
});

test("getSolveMoves returns the moves of a solving replay", () => {
  const board: Board = {
    destination: { x: 7, y: 7 },
    walls: [],
    pieces: [{ x: 0, y: 0, type: "puck" }],
    holes: [],
    portals: [],
  };
  const right: Move = [
    { x: 0, y: 0 },
    { x: 7, y: 0 },
  ];
  const down: Move = [
    { x: 7, y: 0 },
    { x: 7, y: 7 },
  ];
  const result = getSolveMoves(
    { moves: [right, down], flash: false, level: null },
    { board, flashStart: undefined },
  );

  assertEquals(result, [right, down]);
});

test("getSolveMoves rejects moves that don't solve", () => {
  const board: Board = {
    destination: { x: 7, y: 7 },
    walls: [],
    pieces: [{ x: 0, y: 0, type: "puck" }],
    holes: [],
    portals: [],
  };
  const right: Move = [
    { x: 0, y: 0 },
    { x: 7, y: 0 },
  ];
  const result = getSolveMoves(
    { moves: [right], flash: false, level: null },
    { board, flashStart: undefined },
  );

  assertEquals(result, null);
});

test("getSolveMoves rejects moves that don't play", () => {
  const board: Board = {
    destination: { x: 7, y: 7 },
    walls: [],
    pieces: [{ x: 0, y: 0, type: "puck" }],
    holes: [],
    portals: [],
  };
  const down: Move = [
    { x: 7, y: 0 },
    { x: 7, y: 7 },
  ];
  const result = getSolveMoves(
    { moves: [down], flash: false, level: null },
    { board, flashStart: undefined },
  );

  assertEquals(result, null);
});

test("getSolveMoves puts the Flash start first", () => {
  const board: Board = {
    destination: { x: 7, y: 7 },
    walls: [],
    pieces: [{ x: 0, y: 0, type: "puck" }],
    holes: [],
    portals: [],
  };
  const right: Move = [
    { x: 0, y: 0 },
    { x: 7, y: 0 },
  ];
  const down: Move = [
    { x: 7, y: 0 },
    { x: 7, y: 7 },
  ];
  const result = getSolveMoves(
    { moves: [down], flash: true, level: null },
    { board, flashStart: [right] },
  );

  assertEquals(result, [right, down]);
});

test("getSolveMoves rejects Flash on a puzzle without a Flash start", () => {
  const board: Board = {
    destination: { x: 7, y: 7 },
    walls: [],
    pieces: [{ x: 0, y: 0, type: "puck" }],
    holes: [],
    portals: [],
  };
  const right: Move = [
    { x: 0, y: 0 },
    { x: 7, y: 0 },
  ];
  const down: Move = [
    { x: 7, y: 0 },
    { x: 7, y: 7 },
  ];
  const result = getSolveMoves(
    { moves: [right, down], flash: true, level: null },
    { board, flashStart: undefined },
  );

  assertEquals(result, null);
});

test("getSolveHref keeps the moves in the URL", () => {
  const right: Move = [
    { x: 0, y: 0 },
    { x: 7, y: 0 },
  ];
  const down: Move = [
    { x: 7, y: 0 },
    { x: 7, y: 7 },
  ];
  const result = getSolveHref({
    slug: "x",
    moves: [right, down],
    flash: false,
    level: null,
  });

  assertEquals(result, "/puzzles/x?moves=A1H1-H8");
});

test("getSolveHref keeps Flash", () => {
  const down: Move = [
    { x: 7, y: 0 },
    { x: 7, y: 7 },
  ];
  const result = getSolveHref({
    slug: "x",
    moves: [down],
    flash: true,
    level: null,
  });

  assertEquals(result, "/puzzles/x?moves=H1H8&variant=flash");
});

test("getSolveHref without moves has no query", () => {
  const result = getSolveHref({
    slug: "x",
    moves: [],
    flash: false,
    level: null,
  });

  assertEquals(result, "/puzzles/x");
});

test("getSolveErrorHref reports the error", () => {
  const result = getSolveErrorHref({ slug: "x", flash: false, level: null });

  assertEquals(result, "/puzzles/x?error=invalid+solve");
});

test("getSolveErrorHref keeps Flash", () => {
  const result = getSolveErrorHref({ slug: "x", flash: true, level: null });

  assertEquals(result, "/puzzles/x?error=invalid+solve&variant=flash");
});

test("parseSolve reads the level from the URL", () => {
  const form = new FormData();
  form.set("id", "abc");
  form.set("moves", "[]");
  const result = parseSolve("karla", form, new URL("http://x/p?level=easy"));

  assertEquals(result.level, "easy");
});

test("parseSolve lets Flash win over a level", () => {
  const form = new FormData();
  form.set("id", "abc");
  form.set("moves", "[]");
  const result = parseSolve(
    "karla",
    form,
    new URL("http://x/p?variant=flash&level=easy"),
  );

  assertEquals(result.level, null);
});

test("getSolveMoves puts a level's start in front", () => {
  const board: Board = {
    destination: { x: 7, y: 7 },
    walls: [],
    pieces: [{ x: 0, y: 0, type: "puck" }],
    holes: [],
    portals: [],
  };
  const right: Move = [
    { x: 0, y: 0 },
    { x: 7, y: 0 },
  ];
  const down: Move = [
    { x: 7, y: 0 },
    { x: 7, y: 7 },
  ];
  const result = getSolveMoves(
    { moves: [down], flash: false, level: "easy" },
    { board, easyStart: [right] },
  );

  assertEquals(result, [right, down]);
});

test("getSolveHref keeps the level", () => {
  const result = getSolveHref({
    slug: "karla",
    moves: [],
    flash: false,
    level: "medium",
  });

  assertEquals(result, "/puzzles/karla?level=medium");
});

test("getSolvePostHref keeps the level", () => {
  const result = getSolvePostHref({
    slug: "karla",
    flash: false,
    level: "easy",
  });

  assertEquals(result, "/puzzles/karla?level=easy");
});

test("getSolveErrorHref keeps the level", () => {
  const result = getSolveErrorHref({
    slug: "karla",
    flash: false,
    level: "easy",
  });

  assertEquals(result, "/puzzles/karla?error=invalid+solve&level=easy");
});

test("getSavedHref lands on the solved board marked saved", () => {
  const result = getSavedHref({
    slug: "karla",
    moves: [],
    flash: false,
    level: "easy",
  });

  assertEquals(result, "/puzzles/karla?level=easy&saved=1");
});

test("getSavedHref says when the solve took a new path", () => {
  const result = getSavedHref(
    { slug: "karla", moves: [], flash: false, level: "easy" },
    { isPioneer: true },
  );

  assertEquals(result, "/puzzles/karla?level=easy&saved=1&pioneer=1");
});
