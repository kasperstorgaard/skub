import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  derivePlayRules,
  derivePlayState,
  getPuzzleState,
  isOnFlashBoard,
} from "@/game/puzzle-state.ts";
import type { Move } from "@/game/types.ts";

test("derivePlayRules: Flash starts from the board after the Flash start", () => {
  const result = derivePlayRules(
    {
      board: {
        destination: { x: 0, y: 7 },
        walls: [],
        pieces: [{ x: 0, y: 0, type: "puck" }],
        holes: [],
        portals: [],
      },
      flashStart: [
        [
          { x: 0, y: 0 },
          { x: 7, y: 0 },
        ],
      ],
      minMoves: 5,
    },
    { moves: [], flash: true, level: null },
  );

  assertEquals(result.start.pieces, [{ x: 7, y: 0, type: "puck" }]);
});

test("derivePlayRules: Flash's shortest path leaves out the Flash start", () => {
  const result = derivePlayRules(
    {
      board: {
        destination: { x: 0, y: 7 },
        walls: [],
        pieces: [{ x: 0, y: 0, type: "puck" }],
        holes: [],
        portals: [],
      },
      flashStart: [
        [
          { x: 0, y: 0 },
          { x: 7, y: 0 },
        ],
      ],
      minMoves: 5,
    },
    { moves: [], flash: true, level: null },
  );

  assertEquals(result.minMoves, 4);
});

test("derivePlayRules: the shortest path is the puzzle's when Flash is off", () => {
  const result = derivePlayRules(
    {
      board: {
        destination: { x: 0, y: 7 },
        walls: [],
        pieces: [{ x: 0, y: 0, type: "puck" }],
        holes: [],
        portals: [],
      },
      flashStart: [
        [
          { x: 0, y: 0 },
          { x: 7, y: 0 },
        ],
      ],
      minMoves: 5,
    },
    { moves: [], flash: false, level: null },
  );

  assertEquals(result.minMoves, 5);
});

test("derivePlayRules: a move into a portal loop locks the board", () => {
  const result = derivePlayRules(
    {
      board: {
        destination: { x: 0, y: 7 },
        walls: [],
        pieces: [{ x: 3, y: 0, type: "puck" }],
        holes: [],
        portals: [
          { x: 5, y: 0 },
          { x: 1, y: 0 },
        ],
      },
      minMoves: 5,
    },
    {
      moves: [
        [
          { x: 3, y: 0 },
          { x: 5, y: 0 },
        ],
      ],
      flash: false,
      level: null,
    },
  );

  assertEquals(result.locked, true);
});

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
    level: null,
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

test("derivePlayState: ?variant=flash starts the board after the Flash start", () => {
  const result = derivePlayState(
    new URL("https://skub.app/puzzles/x?variant=flash"),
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

test("derivePlayState: ?variant=flash turns Flash on", () => {
  const result = derivePlayState(
    new URL("https://skub.app/puzzles/x?variant=flash"),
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

test("derivePlayState: ?variant=flash is ignored without a Flash start", () => {
  const result = derivePlayState(
    new URL("https://skub.app/puzzles/x?variant=flash"),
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
    new URL("https://skub.app/puzzles/x?variant=flash&moves=A8D4"),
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

test("getPuzzleState: the hint knows it was spent", () => {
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
    new URL("https://skub.app/puzzles/x?variant=flash"),
    { name: "Ada", stars: ["flash"] },
    { solved: true, flash: true, error: null },
  );

  assertEquals(result, { kind: "celebrate", stars: ["flash"], save: false });
});

test("getPuzzleState: ?flash=1 on an unsolved board is the Flash dialog", () => {
  const result = getPuzzleState(
    new URL("https://skub.app/puzzles/x?flash=1"),
    { name: "Ada", stars: [] },
    { solved: false, flash: false, error: null },
  );

  assertEquals(result, { kind: "flash", on: false });
});

test("getPuzzleState: the Flash dialog knows Flash is on", () => {
  const result = getPuzzleState(
    new URL("https://skub.app/puzzles/x?variant=flash&flash=1"),
    { name: "Ada", stars: [] },
    { solved: false, flash: true, error: null },
  );

  assertEquals(result, { kind: "flash", on: true });
});

test("getPuzzleState: a solved board celebrates despite ?flash=1", () => {
  const result = getPuzzleState(
    new URL("https://skub.app/puzzles/x?flash=1"),
    { name: "Ada", stars: ["solve"] },
    { solved: true, flash: false, error: null },
  );

  assertEquals(result, { kind: "celebrate", stars: ["solve"], save: false });
});

test("getPuzzleState: the hint wins over ?flash=1, one sub-state at a time", () => {
  const result = getPuzzleState(
    new URL("https://skub.app/puzzles/x?hint=1&flash=1"),
    { name: "Ada", stars: [] },
    { solved: false, flash: false, error: null },
  );

  assertEquals(result, { kind: "hint" });
});

test("getPuzzleState: any other flash value is play", () => {
  const result = getPuzzleState(
    new URL("https://skub.app/puzzles/x?flash=0"),
    { name: "Ada", stars: [] },
    { solved: false, flash: false, error: null },
  );

  assertEquals(result, { kind: "play" });
});

test("getPuzzleState: the rating dialog shows over a solved board", () => {
  const result = getPuzzleState(
    new URL("https://skub.test/puzzles/karla?dialog=feedback"),
    { name: "Ada", stars: [] },
    { solved: true, flash: false, error: null },
  );
  assertEquals(result, { kind: "feedback", step: "ask" });
});

test("getPuzzleState: a solved board with ?closed=1 is back to play", () => {
  const result = getPuzzleState(
    new URL("https://skub.app/puzzles/x?closed=1"),
    { name: "Ada", stars: ["solve"] },
    { solved: true, flash: false, error: null },
  );

  assertEquals(result, { kind: "play" });
});

test("derivePlayState starts a level's board after its start", () => {
  const right: Move = [
    { x: 0, y: 0 },
    { x: 7, y: 0 },
  ];
  const result = derivePlayState(new URL("http://x/p?level=easy"), {
    board: {
      destination: { x: 7, y: 7 },
      walls: [],
      pieces: [{ x: 0, y: 0, type: "puck" }],
      holes: [],
      portals: [],
    },
    easyStart: [right],
  });

  assertEquals(result.board.pieces, [{ x: 7, y: 0, type: "puck" }]);
});

test("derivePlayState plays a level with no start as authored", () => {
  const result = derivePlayState(new URL("http://x/p?level=easy"), {
    board: {
      destination: { x: 7, y: 7 },
      walls: [],
      pieces: [{ x: 0, y: 0, type: "puck" }],
      holes: [],
      portals: [],
    },
  });

  assertEquals(result.level, null);
});

test("derivePlayState names the level it plays", () => {
  const result = derivePlayState(new URL("http://x/p?level=medium"), {
    board: {
      destination: { x: 7, y: 7 },
      walls: [],
      pieces: [{ x: 0, y: 0, type: "puck" }],
      holes: [],
      portals: [],
    },
    mediumStart: [
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
    ],
  });

  assertEquals(result.level, "medium");
});

test("derivePlayRules: a level's shortest path leaves out its start", () => {
  const result = derivePlayRules(
    {
      board: {
        destination: { x: 7, y: 7 },
        walls: [],
        pieces: [{ x: 0, y: 0, type: "puck" }],
        holes: [],
        portals: [],
      },
      easyStart: [
        [
          { x: 0, y: 0 },
          { x: 7, y: 0 },
        ],
      ],
      minMoves: 5,
    },
    { moves: [], flash: false, level: "easy" },
  );

  assertEquals(result.minMoves, 4);
});

test("getPuzzleState offers a save on a board above the top level", () => {
  const result = getPuzzleState(
    new URL("http://x/puzzles/p"),
    { name: "Ada", stars: ["solve"], levelVsTop: "above" },
    { solved: true, flash: false, error: null },
  );

  assertEquals(result, { kind: "celebrate", stars: ["solve"], save: true });
});

test("getPuzzleState offers a save on a board below the top level", () => {
  const result = getPuzzleState(
    new URL("http://x/puzzles/p"),
    { name: "Ada", stars: ["solve"], levelVsTop: "below" },
    { solved: true, flash: false, error: null },
  );

  assertEquals(result, { kind: "celebrate", stars: ["solve"], save: true });
});

test("getPuzzleState offers no save once the solve is saved, below the top level", () => {
  const result = getPuzzleState(
    new URL("http://x/puzzles/p?saved=1"),
    { name: "Ada", stars: ["solve"], levelVsTop: "below" },
    { solved: true, flash: false, error: null },
  );

  assertEquals(result, { kind: "celebrate", stars: ["solve"], save: false });
});

test("getPuzzleState offers no save once the solve is saved, with no star yet", () => {
  const result = getPuzzleState(
    new URL("http://x/puzzles/p?saved=1"),
    { name: "Ada", stars: [] },
    { solved: true, flash: false, error: null },
  );

  assertEquals(result, { kind: "celebrate", stars: [], save: false });
});

test("getPuzzleState explains Flash as on when its level board is played", () => {
  const result = getPuzzleState(
    new URL("http://x/puzzles/p?flash=1"),
    { name: "Ada", stars: [] },
    { solved: false, flash: false, error: null, onFlashBoard: true },
  );

  assertEquals(result, { kind: "flash", on: true });
});

test("isOnFlashBoard is true on the Flash variant", () => {
  const result = isOnFlashBoard({ flash: true, level: null });

  assertEquals(result, true);
});

test("isOnFlashBoard is true on Flash's level", () => {
  const result = isOnFlashBoard({ flash: false, level: "easy" }, "easy");

  assertEquals(result, true);
});

test("isOnFlashBoard is false on another level", () => {
  const result = isOnFlashBoard({ flash: false, level: "medium" }, "easy");

  assertEquals(result, false);
});

test("isOnFlashBoard is false when the puzzle has no Flash level", () => {
  const result = isOnFlashBoard({ flash: false, level: null });

  assertEquals(result, false);
});

test("getPuzzleState: a bare URL with levels on offer is the picker", () => {
  const result = getPuzzleState(
    new URL("https://skub.app/puzzles/x"),
    { name: "Ada", stars: [] },
    {
      solved: false,
      flash: false,
      error: null,
      levels: ["easy", "hard"],
    },
  );

  assertEquals(result, { kind: "pick", levels: ["easy", "hard"] });
});

test("getPuzzleState: a puzzle with one level is play", () => {
  const result = getPuzzleState(
    new URL("https://skub.app/puzzles/x"),
    { name: "Ada", stars: [] },
    { solved: false, flash: false, error: null, levels: ["hard"] },
  );

  assertEquals(result, { kind: "play" });
});

test("getPuzzleState: a URL with a param is play, not the picker", () => {
  const result = getPuzzleState(
    new URL("https://skub.app/puzzles/x?level=easy"),
    { name: "Ada", stars: [] },
    { solved: false, flash: false, error: null, levels: ["easy", "hard"] },
  );

  assertEquals(result, { kind: "play" });
});
