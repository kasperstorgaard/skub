import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  generateStarts,
  getLevel,
  getFlashLevel,
  getLevels,
  getMovesLabel,
  getOfferedLevels,
  getNamedLevel,
  getMovesLeft,
  getOfferedFlashLevel,
  getPlayedLevel,
  getSolutionsLevel,
  getSolutionsTabs,
  getSolveLevel,
  getStartLength,
  getStoredLevels,
  getStarts,
  isAboveLevel,
} from "@/game/levels.ts";

test("getLevel() puts 10 moves at hard", () => {
  const result = getLevel(10);

  assertEquals(result, "hard");
});

test("getLevel() puts 9 moves at hard", () => {
  const result = getLevel(9);

  assertEquals(result, "hard");
});

test("getLevel() puts 8 moves at medium", () => {
  const result = getLevel(8);

  assertEquals(result, "medium");
});

test("getLevel() puts 7 moves at medium", () => {
  const result = getLevel(7);

  assertEquals(result, "medium");
});

test("getLevel() puts 6 moves at easy", () => {
  const result = getLevel(6);

  assertEquals(result, "easy");
});

test("getLevel() counts 4 moves as easy", () => {
  const result = getLevel(4);

  assertEquals(result, "easy");
});

test("getLevels() offers a hard puzzle every level", () => {
  const result = getLevels(10);

  assertEquals(result, ["easy", "medium", "hard"]);
});

test("getLevels() stops a medium puzzle at medium", () => {
  const result = getLevels(8);

  assertEquals(result, ["easy", "medium"]);
});

test("getLevels() gives a short puzzle only easy", () => {
  const result = getLevels(4);

  assertEquals(result, ["easy"]);
});

test("getStartLength() leaves 7 moves of a 9-move puzzle at medium", () => {
  const result = getStartLength(9, "medium");

  assertEquals(result, 2);
});

test("getStartLength() leaves 8 moves of a 10-move puzzle at medium", () => {
  const result = getStartLength(10, "medium");

  assertEquals(result, 2);
});

test("getStartLength() leaves 8 moves of a 12-move puzzle at medium", () => {
  const result = getStartLength(12, "medium");

  assertEquals(result, 4);
});

test("getStartLength() leaves 5 moves of a 7-move puzzle at easy", () => {
  const result = getStartLength(7, "easy");

  assertEquals(result, 2);
});

test("getStartLength() leaves 6 moves of an 8-move puzzle at easy", () => {
  const result = getStartLength(8, "easy");

  assertEquals(result, 2);
});

test("getStartLength() leaves 5 moves of a 9-move puzzle at easy", () => {
  const result = getStartLength(9, "easy");

  assertEquals(result, 4);
});

test("getStartLength() leaves 6 moves of a 10-move puzzle at easy", () => {
  const result = getStartLength(10, "easy");

  assertEquals(result, 4);
});

test("getStartLength() plays nothing at the authored level", () => {
  const result = getStartLength(8, "medium");

  assertEquals(result, 0);
});

test("getStartLength() plays nothing in a puzzle that is already easy", () => {
  const result = getStartLength(4, "easy");

  assertEquals(result, 0);
});

test("getStartLength() plays nothing above the authored level", () => {
  const result = getStartLength(8, "hard");

  assertEquals(result, 0);
});

test("generateStarts() takes both starts off one solution of a 9-move puzzle", () => {
  const result = generateStarts({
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
  });

  assertEquals(result, {
    mediumStart: [
      [
        { x: 7, y: 2 },
        { x: 7, y: 7 },
      ],
      [
        { x: 7, y: 7 },
        { x: 0, y: 7 },
      ],
    ],
    easyStart: [
      [
        { x: 7, y: 2 },
        { x: 7, y: 7 },
      ],
      [
        { x: 7, y: 7 },
        { x: 0, y: 7 },
      ],
      [
        { x: 0, y: 7 },
        { x: 0, y: 5 },
      ],
      [
        { x: 4, y: 1 },
        { x: 0, y: 1 },
      ],
    ],
  });
});

test("generateStarts() gives a short puzzle no starts", () => {
  const result = generateStarts({
    minMoves: 4,
    board: {
      destination: { x: 0, y: 1 },
      pieces: [{ x: 0, y: 0, type: "puck" }],
      walls: [],
      holes: [],
      portals: [],
    },
  });

  assertEquals(result, {});
});

test("generateStarts() gives up when the solver can't solve it", () => {
  const result = generateStarts({
    minMoves: 12,
    board: {
      destination: { x: 0, y: 1 },
      pieces: [{ x: 0, y: 0, type: "puck" }],
      walls: [],
      holes: [],
      portals: [],
    },
  });

  assertEquals(result, undefined);
});

test("getStarts() cuts the medium start from a chosen solution", () => {
  const result = getStarts(9, [
    [
      { x: 0, y: 0 },
      { x: 0, y: 7 },
    ],
    [
      { x: 0, y: 7 },
      { x: 7, y: 7 },
    ],
    [
      { x: 7, y: 7 },
      { x: 7, y: 2 },
    ],
  ]);

  assertEquals(result.mediumStart?.length, 2);
});

test("getStarts() gives an 8-move puzzle no medium start", () => {
  const result = getStarts(8, [
    [
      { x: 0, y: 0 },
      { x: 0, y: 7 },
    ],
    [
      { x: 0, y: 7 },
      { x: 7, y: 7 },
    ],
  ]);

  assertEquals(result.mediumStart, undefined);
});

test("getMovesLeft() leaves 6 moves of a 10-move puzzle at easy", () => {
  const result = getMovesLeft(10, "easy");

  assertEquals(result, 6);
});

test("getMovesLeft() leaves 7 moves of a 9-move puzzle at medium", () => {
  const result = getMovesLeft(9, "medium");

  assertEquals(result, 7);
});

test("getPlayedLevel() plays the asked level when the puzzle has its start", () => {
  const result = getPlayedLevel(
    {
      minMoves: 10,
      easyStart: [
        [
          { x: 0, y: 0 },
          { x: 7, y: 0 },
        ],
      ],
    },
    "easy",
  );

  assertEquals(result, "easy");
});

test("getPlayedLevel() plays the authored level when the start is missing", () => {
  const result = getPlayedLevel({ minMoves: 10 }, "easy");

  assertEquals(result, "hard");
});

test("getPlayedLevel() plays the authored level when none is asked", () => {
  const result = getPlayedLevel({ minMoves: 8 }, null);

  assertEquals(result, "medium");
});

test("getOfferedLevels() offers the authored level and the lower ones with a start", () => {
  const result = getOfferedLevels({
    minMoves: 9,
    mediumStart: [
      [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ],
    ],
    easyStart: [
      [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ],
    ],
  });

  assertEquals(result, ["easy", "medium", "hard"]);
});

test("getOfferedLevels() leaves out a lower level without a start", () => {
  const result = getOfferedLevels({ minMoves: 9 });

  assertEquals(result, ["hard"]);
});

test("getNamedLevel() names the level picked where it plays the board", () => {
  const result = getNamedLevel({ minMoves: 8 }, "medium", "hard");

  assertEquals(result, "hard");
});

test("getNamedLevel() names the board's level where the pick plays another", () => {
  const result = getNamedLevel(
    {
      minMoves: 9,
      easyStart: [
        [
          { x: 0, y: 0 },
          { x: 7, y: 0 },
        ],
      ],
    },
    "easy",
    "hard",
  );

  assertEquals(result, "easy");
});

test("getNamedLevel() names the board's level with nothing picked", () => {
  const result = getNamedLevel({ minMoves: 8 }, null);

  assertEquals(result, "medium");
});

test("getNamedLevel() keeps an onboarding board's own level", () => {
  const result = getNamedLevel(
    { minMoves: 5, onboardingLevel: 2 },
    null,
    "hard",
  );

  assertEquals(result, "easy");
});

test("getMovesLabel() names the level and the moves played", () => {
  const result = getMovesLabel({ level: "medium", moves: 3, best: 9 });

  assertEquals(result, "Level: Medium. 3 moves");
});

test("getMovesLabel() names the best before the first move", () => {
  const result = getMovesLabel({ level: "medium", moves: 0, best: 9 });

  assertEquals(result, "Level: Medium. Your best: 9 moves");
});

test("getMovesLabel() says a level without a best isn't solved", () => {
  const result = getMovesLabel({ level: "hard", moves: 0 });

  assertEquals(result, "Level: Hard. Not solved yet");
});

test("getMovesLabel() gives the count alone without a level", () => {
  const result = getMovesLabel({ moves: 1 });

  assertEquals(result, "1 move");
});

test("getFlashLevel() maps 7 moves left to medium", () => {
  const result = getFlashLevel(10, [
    [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ],
    [
      { x: 1, y: 0 },
      { x: 2, y: 0 },
    ],
    [
      { x: 2, y: 0 },
      { x: 3, y: 0 },
    ],
  ]);

  assertEquals(result, "medium");
});

test("getFlashLevel() clamps a long puzzle to medium, never hard", () => {
  const result = getFlashLevel(12, [
    [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ],
  ]);

  assertEquals(result, "medium");
});

test("getFlashLevel() maps 6 moves left to easy", () => {
  const result = getFlashLevel(8, [
    [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ],
    [
      { x: 1, y: 0 },
      { x: 2, y: 0 },
    ],
  ]);

  assertEquals(result, "easy");
});

test("getFlashLevel() counts 4 moves left as easy", () => {
  const result = getFlashLevel(5, [
    [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ],
  ]);

  assertEquals(result, "easy");
});

test("a full solve without a level sits on the authored board's level", () => {
  const result = getStoredLevels({ minMoves: 10 }).full;

  assertEquals(result, "hard");
});

test("a Flash solve without a level sits where its start's moves left map", () => {
  const result = getStoredLevels({
    minMoves: 8,
    flashStart: [
      [
        { x: 0, y: 0 },
        { x: 0, y: 5 },
      ],
      [
        { x: 1, y: 0 },
        { x: 1, y: 5 },
      ],
    ],
  }).flash;

  assertEquals(result, "easy");
});

test("a solve counts at its own level", () => {
  const result = getSolveLevel(
    { level: "easy", flash: false },
    { full: "hard", flash: "medium" },
  );

  assertEquals(result, "easy");
});

test("a full solve stored without a level counts at the authored one", () => {
  const result = getSolveLevel(
    { level: null, flash: false },
    { full: "hard", flash: "medium" },
  );

  assertEquals(result, "hard");
});

test("a Flash solve stored without a level counts at Flash's mapped one", () => {
  const result = getSolveLevel(
    { level: null, flash: true },
    { full: "hard", flash: "medium" },
  );

  assertEquals(result, "medium");
});

test("the solutions show the level asked for", () => {
  const result = getSolutionsLevel(["easy", "medium", "hard"], {
    asked: "easy",
    solved: "medium",
  });

  assertEquals(result, "easy");
});

test("the solutions default to the viewer's solved level", () => {
  const result = getSolutionsLevel(["easy", "medium", "hard"], {
    asked: null,
    solved: "medium",
  });

  assertEquals(result, "medium");
});

test("the solutions default to the top level for a viewer who has not solved it", () => {
  const result = getSolutionsLevel(["easy", "medium", "hard"], { asked: null });

  assertEquals(result, "hard");
});

test("a level the puzzle lacks shows the top one", () => {
  const result = getSolutionsLevel(["easy", "medium"], { asked: "hard" });

  assertEquals(result, "medium");
});

test("a Flash solve shows at the level its board maps to", () => {
  const result = getOfferedFlashLevel(["easy", "medium", "hard"], {
    minMoves: 10,
    flashStart: [
      [
        { x: 0, y: 0 },
        { x: 0, y: 5 },
      ],
      [
        { x: 0, y: 5 },
        { x: 3, y: 5 },
      ],
      [
        { x: 3, y: 5 },
        { x: 3, y: 0 },
      ],
    ],
  });

  assertEquals(result, "medium");
});

test("a Flash solve shows one level up when its own is not offered", () => {
  const result = getOfferedFlashLevel(["medium"], {
    minMoves: 7,
    flashStart: [
      [
        { x: 0, y: 0 },
        { x: 0, y: 5 },
      ],
    ],
  });

  assertEquals(result, "medium");
});

test("the solutions default to the level a viewer's Flash solves show at", () => {
  const result = getSolutionsLevel(["easy", "medium", "hard"], {
    asked: null,
    flash: "medium",
  });

  assertEquals(result, "medium");
});

test("the solutions default to a Flash solve's level above the solved one", () => {
  const result = getSolutionsLevel(["easy", "medium", "hard"], {
    asked: null,
    solved: "easy",
    flash: "medium",
  });

  assertEquals(result, "medium");
});

test("the solutions default to the solved level above a Flash solve's", () => {
  const result = getSolutionsLevel(["easy", "medium", "hard"], {
    asked: null,
    solved: "hard",
    flash: "medium",
  });

  assertEquals(result, "hard");
});

test("medium is above easy", () => {
  const result = isAboveLevel("medium", "easy");

  assertEquals(result, true);
});

test("getSolutionsTabs() gives a tab per level when all three boards differ", () => {
  const result = getSolutionsTabs({
    minMoves: 9,
    mediumStart: [
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
    ],
    easyStart: [
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
    ],
  });

  assertEquals(result, [
    { level: "easy", label: "Easy" },
    { level: "medium", label: "Medium" },
    { level: "hard", label: "Hard" },
  ]);
});

test("getSolutionsTabs() joins hard to the medium board", () => {
  const result = getSolutionsTabs({
    minMoves: 8,
    easyStart: [
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
    ],
  });

  assertEquals(result, [
    { level: "easy", label: "Easy" },
    { level: "medium", label: "Medium + Hard" },
  ]);
});

test("getSolutionsTabs() calls a puzzle's one board All", () => {
  const result = getSolutionsTabs({ minMoves: 4 });

  assertEquals(result, [{ level: "easy", label: "All" }]);
});

test("getSolutionsTabs() joins a level with no start to the board it plays", () => {
  const result = getSolutionsTabs({
    minMoves: 9,
    easyStart: [
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
    ],
  });

  assertEquals(result, [
    { level: "easy", label: "Easy" },
    { level: "hard", label: "Medium + Hard" },
  ]);
});
