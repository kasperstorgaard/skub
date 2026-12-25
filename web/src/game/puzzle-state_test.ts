import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  derivePlayRules,
  derivePlayState,
  getBoardUrl,
  getPuzzleState,
  getHardModeHref,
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
    minMoves: 8,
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
      minMoves: 8,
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
      minMoves: 8,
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
      minMoves: 8,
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
      minMoves: 8,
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
      minMoves: 8,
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
      minMoves: 8,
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
      minMoves: 8,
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
      minMoves: 8,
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
      minMoves: 8,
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
      minMoves: 8,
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
      minMoves: 8,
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
      minMoves: 8,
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
      minMoves: 8,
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
    minMoves: 8,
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
    minMoves: 8,
  });

  assertEquals(result.level, "medium");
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
    minMoves: 8,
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

test("getBoardUrl names the authored level on a bare URL", () => {
  const result = getBoardUrl(new URL("https://skub.app/puzzles/x"), {
    minMoves: 5,
  });

  assertEquals(result.href, "https://skub.app/puzzles/x?level=easy");
});

test("getBoardUrl keeps a level the puzzle has a start for", () => {
  const result = getBoardUrl(
    new URL("https://skub.app/puzzles/x?level=easy&moves=A1A8"),
    {
      minMoves: 8,
      easyStart: [
        [
          { x: 0, y: 0 },
          { x: 7, y: 0 },
        ],
      ],
    },
  );

  assertEquals(result.href, "https://skub.app/puzzles/x?level=easy&moves=A1A8");
});

test("getBoardUrl names the authored level in place of one with no start", () => {
  const result = getBoardUrl(new URL("https://skub.app/puzzles/x?level=easy"), {
    minMoves: 8,
  });

  assertEquals(result.href, "https://skub.app/puzzles/x?level=medium");
});

test("getBoardUrl leaves a Flash board without a level", () => {
  const result = getBoardUrl(
    new URL("https://skub.app/puzzles/x?variant=flash"),
    {
      minMoves: 8,
      flashStart: [
        [
          { x: 0, y: 0 },
          { x: 7, y: 0 },
        ],
      ],
    },
  );

  assertEquals(result.href, "https://skub.app/puzzles/x?variant=flash");
});

test("getHardModeHref sends a bare URL to the top level on offer", () => {
  const result = getHardModeHref(
    new URL("https://skub.app/puzzles/x"),
    { hardMode: true },
    ["easy", "medium"],
  );

  assertEquals(result, "https://skub.app/puzzles/x?level=medium");
});

test("getHardModeHref leaves a bare URL without hard mode", () => {
  const result = getHardModeHref(new URL("https://skub.app/puzzles/x"), {}, [
    "easy",
    "hard",
  ]);

  assertEquals(result, null);
});

test("getHardModeHref leaves a URL with a param", () => {
  const result = getHardModeHref(
    new URL("https://skub.app/puzzles/x?level=easy"),
    { hardMode: true },
    ["easy", "hard"],
  );

  assertEquals(result, null);
});

test("getHardModeHref leaves a puzzle with no levels on offer", () => {
  const result = getHardModeHref(
    new URL("https://skub.app/puzzles/x"),
    { hardMode: true },
    [],
  );

  assertEquals(result, null);
});
