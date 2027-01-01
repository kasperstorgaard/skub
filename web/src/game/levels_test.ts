import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  generateStarts,
  getLevel,
  getLevels,
  getMovesBand,
  getMovesLabel,
  getOfferedLevels,
  getBoardName,
  getLevelMark,
  getNoLevelText,
  getPickerLevel,
  getMovesLeft,
  getPlayedLevel,
  getSolutionsLevel,
  getSolutionsTabs,
  getSolveLevel,
  getStartLength,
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

test("getMovesBand() asks 5 to 6 moves at easy", () => {
  const result = getMovesBand("easy");

  assertEquals(result, { min: 5, max: 6 });
});

test("getMovesBand() asks 7 to 8 moves at medium", () => {
  const result = getMovesBand("medium");

  assertEquals(result, { min: 7, max: 8 });
});

test("getMovesBand() asks 9 moves or more at hard", () => {
  const result = getMovesBand("hard");

  assertEquals(result, { min: 9 });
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

test("getPickerLevel() opens on the level picked where it plays the board", () => {
  const result = getPickerLevel({ minMoves: 8 }, "medium", "hard");

  assertEquals(result, "hard");
});

test("getPickerLevel() opens on the board's level where the pick plays another", () => {
  const result = getPickerLevel(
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

test("getPickerLevel() opens on the board's level with nothing picked", () => {
  const result = getPickerLevel({ minMoves: 8 }, null);

  assertEquals(result, "medium");
});

test("getPickerLevel() opens on an onboarding board's own level", () => {
  const result = getPickerLevel(
    { minMoves: 5, onboardingLevel: 2 },
    null,
    "hard",
  );

  assertEquals(result, "easy");
});

test("getBoardName() names the level lacked by the board picked for", () => {
  const result = getBoardName({ minMoves: 8 }, "medium", "hard");

  assertEquals(result, { level: "medium", lacks: "hard" });
});

test("getBoardName() gives the level alone when it is the one picked", () => {
  const result = getBoardName({ minMoves: 8 }, "medium", "medium");

  assertEquals(result, { level: "medium" });
});

test("getBoardName() gives the level alone where the pick plays another board", () => {
  const result = getBoardName(
    {
      minMoves: 8,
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

  assertEquals(result, { level: "easy" });
});

test("getBoardName() gives the level alone with nothing picked", () => {
  const result = getBoardName({ minMoves: 8 }, null);

  assertEquals(result, { level: "medium" });
});

test("getBoardName() gives an onboarding board its level alone", () => {
  const result = getBoardName(
    { minMoves: 5, onboardingLevel: 2 },
    null,
    "hard",
  );

  assertEquals(result, { level: "easy" });
});

test("getNoLevelText() names the level lacked and the top one", () => {
  const result = getNoLevelText("hard", "medium");

  assertEquals(result, "This puzzle has no hard level. Medium is its top");
});

test("getLevelMark() marks a board standing in for a level", () => {
  const result = getLevelMark({ level: "medium", lacks: "hard" });

  assertEquals(result, {
    label: "Medium*",
    note: "This puzzle has no hard level. Medium is its top.",
  });
});

test("getLevelMark() gives a board's own name unmarked", () => {
  const result = getLevelMark({ level: "medium" });

  assertEquals(result, { label: "Medium" });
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

test("a solve counts at its own level", () => {
  const result = getSolveLevel({ level: "easy" }, "hard");

  assertEquals(result, "easy");
});

test("a solve stored without a level counts at the authored one", () => {
  const result = getSolveLevel({ level: null }, "hard");

  assertEquals(result, "hard");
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
    { level: "easy" },
    { level: "medium" },
    { level: "hard" },
  ]);
});

test("getSolutionsTabs() gives no tab to a level the puzzle lacks", () => {
  const result = getSolutionsTabs({
    minMoves: 8,
    easyStart: [
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
    ],
  });

  assertEquals(result, [{ level: "easy" }, { level: "medium" }]);
});

test("getSolutionsTabs() marks the board standing in for the level picked", () => {
  const result = getSolutionsTabs({ minMoves: 4 }, "hard");

  assertEquals(result, [{ level: "easy", lacks: "hard" }]);
});
