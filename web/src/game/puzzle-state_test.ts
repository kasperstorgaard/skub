import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { derivePlayState, getPuzzleState } from "#/game/puzzle-state.ts";

test("derivePlayState: no moves is the start board, unsolved", () => {
  const result = derivePlayState(new URL("https://skub.app/puzzles/x"), {
    board: {
      destination: { x: 0, y: 7 },
      walls: [],
      pieces: [{ x: 0, y: 0, type: "puck" }],
      holes: [],
      portals: [],
    },
  });

  assertEquals(result, {
    moves: [],
    board: {
      destination: { x: 0, y: 7 },
      walls: [],
      pieces: [{ x: 0, y: 0, type: "puck" }],
      holes: [],
      portals: [],
    },
    solved: false,
    flash: false,
    error: null,
  });
});

test("derivePlayState: moves that reach the destination are solved", () => {
  const result = derivePlayState(
    new URL("https://skub.app/puzzles/x?moves=A1A8"),
    {
      board: {
        destination: { x: 0, y: 7 },
        walls: [],
        pieces: [{ x: 0, y: 0, type: "puck" }],
        holes: [],
        portals: [],
      },
    },
  );

  assertEquals(result.solved, true);
});

test("derivePlayState: the board is the one after the moves", () => {
  const result = derivePlayState(
    new URL("https://skub.app/puzzles/x?moves=A1H1"),
    {
      board: {
        destination: { x: 0, y: 7 },
        walls: [],
        pieces: [{ x: 0, y: 0, type: "puck" }],
        holes: [],
        portals: [],
      },
    },
  );

  assertEquals(result.board.pieces, [{ x: 7, y: 0, type: "puck" }]);
});

test("derivePlayState: the cursor cuts the moves played", () => {
  const result = derivePlayState(
    new URL("https://skub.app/puzzles/x?moves=A1A8&cursor=0"),
    {
      board: {
        destination: { x: 0, y: 7 },
        walls: [],
        pieces: [{ x: 0, y: 0, type: "puck" }],
        holes: [],
        portals: [],
      },
    },
  );

  assertEquals(result.solved, false);
});

test("derivePlayState: a cursor that isn't a number is ignored", () => {
  const result = derivePlayState(
    new URL("https://skub.app/puzzles/x?moves=A1A8&cursor=x"),
    {
      board: {
        destination: { x: 0, y: 7 },
        walls: [],
        pieces: [{ x: 0, y: 0, type: "puck" }],
        holes: [],
        portals: [],
      },
    },
  );

  assertEquals(result.solved, true);
});

test("derivePlayState: a negative cursor is ignored", () => {
  const result = derivePlayState(
    new URL("https://skub.app/puzzles/x?moves=A1A8&cursor=-1"),
    {
      board: {
        destination: { x: 0, y: 7 },
        walls: [],
        pieces: [{ x: 0, y: 0, type: "puck" }],
        holes: [],
        portals: [],
      },
    },
  );

  assertEquals(result.solved, true);
});

test("derivePlayState: a move that doesn't play is an invalid move", () => {
  const result = derivePlayState(
    new URL("https://skub.app/puzzles/x?moves=A1D4"),
    {
      board: {
        destination: { x: 0, y: 7 },
        walls: [],
        pieces: [{ x: 0, y: 0, type: "puck" }],
        holes: [],
        portals: [],
      },
    },
  );

  assertEquals(result.error, "invalid move");
});

test("derivePlayState: moves that don't decode are an invalid move", () => {
  const result = derivePlayState(
    new URL("https://skub.app/puzzles/x?moves=nonsense"),
    {
      board: {
        destination: { x: 0, y: 7 },
        walls: [],
        pieces: [{ x: 0, y: 0, type: "puck" }],
        holes: [],
        portals: [],
      },
    },
  );

  assertEquals(result.error, "invalid move");
});

test("derivePlayState: an invalid move leaves the start board", () => {
  const result = derivePlayState(
    new URL("https://skub.app/puzzles/x?moves=A1D4"),
    {
      board: {
        destination: { x: 0, y: 7 },
        walls: [],
        pieces: [{ x: 0, y: 0, type: "puck" }],
        holes: [],
        portals: [],
      },
    },
  );

  assertEquals(result.board.pieces, [{ x: 0, y: 0, type: "puck" }]);
});

test("derivePlayState: ?error= is reported as the error", () => {
  const result = derivePlayState(
    new URL("https://skub.app/puzzles/x?error=boom"),
    {
      board: {
        destination: { x: 0, y: 7 },
        walls: [],
        pieces: [{ x: 0, y: 0, type: "puck" }],
        holes: [],
        portals: [],
      },
    },
  );

  assertEquals(result.error, "boom");
});

test("derivePlayState: ?flash=1 starts the board after the Flash start", () => {
  const result = derivePlayState(
    new URL("https://skub.app/puzzles/x?flash=1"),
    {
      board: {
        destination: { x: 7, y: 7 },
        walls: [],
        pieces: [{ x: 0, y: 0, type: "puck" }],
        holes: [],
        portals: [],
      },
      flashStart: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 7 },
        ],
      ],
    },
  );

  assertEquals(result.board.pieces, [{ x: 0, y: 7, type: "puck" }]);
});

test("derivePlayState: ?flash=1 turns Flash on", () => {
  const result = derivePlayState(
    new URL("https://skub.app/puzzles/x?flash=1"),
    {
      board: {
        destination: { x: 7, y: 7 },
        walls: [],
        pieces: [{ x: 0, y: 0, type: "puck" }],
        holes: [],
        portals: [],
      },
      flashStart: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 7 },
        ],
      ],
    },
  );

  assertEquals(result.flash, true);
});

test("derivePlayState: ?flash=1 is ignored without a Flash start", () => {
  const result = derivePlayState(
    new URL("https://skub.app/puzzles/x?flash=1"),
    {
      board: {
        destination: { x: 7, y: 7 },
        walls: [],
        pieces: [{ x: 0, y: 0, type: "puck" }],
        holes: [],
        portals: [],
      },
    },
  );

  assertEquals(result.flash, false);
});

test("derivePlayState: an invalid move under Flash starts from the Flash start", () => {
  const result = derivePlayState(
    new URL("https://skub.app/puzzles/x?flash=1&moves=A8D4"),
    {
      board: {
        destination: { x: 7, y: 7 },
        walls: [],
        pieces: [{ x: 0, y: 0, type: "puck" }],
        holes: [],
        portals: [],
      },
      flashStart: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 7 },
        ],
      ],
    },
  );

  assertEquals(result.board.pieces, [{ x: 0, y: 7, type: "puck" }]);
});

test("getPuzzleState: an unsolved board is play", () => {
  const result = getPuzzleState(
    new URL("https://skub.app/puzzles/x"),
    { name: "Ada", stars: [] },
    { solved: false, flash: false, error: null },
  );

  assertEquals(result, { kind: "play" });
});

test("getPuzzleState: an error beats everything", () => {
  const result = getPuzzleState(
    new URL("https://skub.app/puzzles/x?hint=1"),
    { name: "Ada", stars: [] },
    { solved: true, flash: false, error: "invalid move" },
  );

  assertEquals(result, { kind: "error", message: "invalid move" });
});

test("getPuzzleState: a solved board with no name asks for one", () => {
  const result = getPuzzleState(
    new URL("https://skub.app/puzzles/x"),
    { name: null, stars: [] },
    { solved: true, flash: false, error: null },
  );

  assertEquals(result, { kind: "name" });
});

test("getPuzzleState: a solved board with a name celebrates with the stars", () => {
  const result = getPuzzleState(
    new URL("https://skub.app/puzzles/x"),
    { name: "Ada", stars: ["solve", "perfect"] },
    { solved: true, flash: false, error: null },
  );

  assertEquals(result, {
    kind: "celebrate",
    stars: ["solve", "perfect"],
    save: false,
  });
});

test("getPuzzleState: a reloaded solved board celebrates despite ?hint=1", () => {
  const result = getPuzzleState(
    new URL("https://skub.app/puzzles/x?hint=1"),
    { name: "Ada", stars: ["solve"] },
    { solved: true, flash: false, error: null },
  );

  assertEquals(result, { kind: "celebrate", stars: ["solve"], save: false });
});

test("getPuzzleState: ?hint=1 on an unsolved board is the hint", () => {
  const result = getPuzzleState(
    new URL("https://skub.app/puzzles/x?hint=1"),
    { name: "Ada", stars: [] },
    { solved: false, flash: false, error: null },
  );

  assertEquals(result, { kind: "hint" });
});

test("getPuzzleState: any other hint value is play", () => {
  const result = getPuzzleState(
    new URL("https://skub.app/puzzles/x?hint=A1B2"),
    { name: "Ada", stars: [] },
    { solved: false, flash: false, error: null },
  );

  assertEquals(result, { kind: "play" });
});

test("getPuzzleState: a solved board with a name and no stars celebrates with a save", () => {
  const result = getPuzzleState(
    new URL("https://skub.app/puzzles/x"),
    { name: "Ada", stars: [] },
    { solved: true, flash: false, error: null },
  );

  assertEquals(result, { kind: "celebrate", stars: [], save: true });
});

test("getPuzzleState: a Flash-only player's full solve celebrates with a save", () => {
  const result = getPuzzleState(
    new URL("https://skub.app/puzzles/x"),
    { name: "Ada", stars: ["flash"] },
    { solved: true, flash: false, error: null },
  );

  assertEquals(result, { kind: "celebrate", stars: ["flash"], save: true });
});

test("getPuzzleState: a Flash solve with the flash star celebrates", () => {
  const result = getPuzzleState(
    new URL("https://skub.app/puzzles/x?flash=1"),
    { name: "Ada", stars: ["flash"] },
    { solved: true, flash: true, error: null },
  );

  assertEquals(result, { kind: "celebrate", stars: ["flash"], save: false });
});
