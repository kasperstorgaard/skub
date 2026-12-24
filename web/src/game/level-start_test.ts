import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getLevelStart } from "@/game/level-start.ts";

test("getLevelStart() gives medium its start", () => {
  const result = getLevelStart(
    {
      mediumStart: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 3 },
        ],
      ],
      easyStart: [
        [
          { x: 1, y: 1 },
          { x: 1, y: 4 },
        ],
      ],
    },
    "medium",
  );

  assertEquals(result, [
    [
      { x: 0, y: 0 },
      { x: 0, y: 3 },
    ],
  ]);
});

test("getLevelStart() gives easy its start", () => {
  const result = getLevelStart(
    {
      mediumStart: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 3 },
        ],
      ],
      easyStart: [
        [
          { x: 1, y: 1 },
          { x: 1, y: 4 },
        ],
      ],
    },
    "easy",
  );

  assertEquals(result, [
    [
      { x: 1, y: 1 },
      { x: 1, y: 4 },
    ],
  ]);
});

test("getLevelStart() plays hard as authored", () => {
  const result = getLevelStart(
    {
      mediumStart: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 3 },
        ],
      ],
    },
    "hard",
  );

  assertEquals(result, []);
});

test("getLevelStart() plays no level as authored", () => {
  const result = getLevelStart(
    {
      mediumStart: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 3 },
        ],
      ],
    },
    null,
  );

  assertEquals(result, []);
});

test("getLevelStart() plays a level with no start as authored", () => {
  const result = getLevelStart({}, "medium");

  assertEquals(result, []);
});

test("getLevelStart() plays easy with no start as authored", () => {
  const result = getLevelStart({}, "easy");

  assertEquals(result, []);
});
