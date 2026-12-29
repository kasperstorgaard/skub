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
  const result = getSolvePostHref({ slug: "x", level: null });

  assertEquals(result, "/puzzles/x");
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
    level: null,
  });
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
    { moves: [right, down], level: null },
    { board },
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
  const result = getSolveMoves({ moves: [right], level: null }, { board });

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
  const result = getSolveMoves({ moves: [down], level: null }, { board });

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
    level: null,
  });

  assertEquals(result, "/puzzles/x?moves=A1H1-H8");
});

test("getSolveHref without moves has no query", () => {
  const result = getSolveHref({
    slug: "x",
    moves: [],
    level: null,
  });

  assertEquals(result, "/puzzles/x");
});

test("getSolveErrorHref reports the error", () => {
  const result = getSolveErrorHref({ slug: "x", level: null });

  assertEquals(result, "/puzzles/x?error=invalid+solve");
});

test("parseSolve reads the level from the URL", () => {
  const form = new FormData();
  form.set("id", "abc");
  form.set("moves", "[]");
  const result = parseSolve("karla", form, new URL("http://x/p?level=easy"));

  assertEquals(result.level, "easy");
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
    { moves: [down], level: "easy" },
    { board, easyStart: [right] },
  );

  assertEquals(result, [right, down]);
});

test("getSolveHref keeps the level", () => {
  const result = getSolveHref({
    slug: "karla",
    moves: [],
    level: "medium",
  });

  assertEquals(result, "/puzzles/karla?level=medium");
});

test("getSolvePostHref keeps the level", () => {
  const result = getSolvePostHref({
    slug: "karla",
    level: "easy",
  });

  assertEquals(result, "/puzzles/karla?level=easy");
});

test("getSolveErrorHref keeps the level", () => {
  const result = getSolveErrorHref({
    slug: "karla",
    level: "easy",
  });

  assertEquals(result, "/puzzles/karla?error=invalid+solve&level=easy");
});

test("getSavedHref lands on the solved board marked saved", () => {
  const result = getSavedHref({
    slug: "karla",
    moves: [],
    level: "easy",
  });

  assertEquals(result, "/puzzles/karla?level=easy&saved=1");
});

test("getSavedHref says when the solve took a new path", () => {
  const result = getSavedHref(
    { slug: "karla", moves: [], level: "easy" },
    { isPioneer: true },
  );

  assertEquals(result, "/puzzles/karla?level=easy&saved=1&pioneer=1");
});
