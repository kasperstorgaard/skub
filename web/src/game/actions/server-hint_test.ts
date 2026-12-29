import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getHintLanding, getServerHintHref } from "./server-hint.ts";

test("getServerHintHref() lands on the same board with the hinted move", () => {
  const result = getServerHintHref(
    {
      slug: "p",
      moves: null,
      cursor: null,
      flash: false,
      level: null,
      hint: null,
    },
    {
      board: {
        pieces: [
          { x: 0, y: 0, type: "puck" },
          { x: 4, y: 0, type: "blocker" },
        ],
        walls: [],
        holes: [],
        portals: [],
        destination: { x: 3, y: 0 },
      },
      minMoves: 1,
    },
  );

  assertEquals(result, "/puzzles/p?hint=1&hint_move=A1D1&hint_left=1");
});

test("getServerHintHref() keeps the moves and cursor", () => {
  const result = getServerHintHref(
    {
      slug: "p",
      moves: "A1A1",
      cursor: "0",
      flash: false,
      level: null,
      hint: null,
    },
    {
      board: {
        pieces: [
          { x: 0, y: 0, type: "puck" },
          { x: 4, y: 0, type: "blocker" },
        ],
        walls: [],
        holes: [],
        portals: [],
        destination: { x: 3, y: 0 },
      },
      minMoves: 1,
    },
  );

  assertEquals(
    result,
    "/puzzles/p?moves=A1A1&cursor=0&hint=1&hint_move=A1D1&hint_left=1",
  );
});

test("getServerHintHref() marks no hint when the budget runs out", () => {
  const result = getServerHintHref(
    {
      slug: "p",
      moves: null,
      cursor: null,
      flash: false,
      level: null,
      hint: null,
    },
    {
      board: {
        pieces: [
          { x: 0, y: 0, type: "puck" },
          { x: 4, y: 0, type: "blocker" },
        ],
        walls: [],
        holes: [],
        portals: [],
        destination: { x: 3, y: 0 },
      },
      minMoves: 1,
    },
    1,
  );

  assertEquals(result, "/puzzles/p?hint=1&hint_none=1");
});

test("getServerHintHref() marks no hint when the puck can't reach the goal", () => {
  const result = getServerHintHref(
    {
      slug: "p",
      moves: null,
      cursor: null,
      flash: false,
      level: null,
      hint: null,
    },
    {
      board: {
        pieces: [{ x: 0, y: 0, type: "puck" }],
        walls: [],
        holes: [],
        portals: [],
        destination: { x: 3, y: 0 },
      },
      minMoves: 1,
    },
  );

  assertEquals(result, "/puzzles/p?hint=1&hint_none=1");
});

test("getServerHintHref() leaves a board with no puck to the dialog", () => {
  const result = getServerHintHref(
    {
      slug: "p",
      moves: null,
      cursor: null,
      flash: false,
      level: null,
      hint: null,
    },
    {
      board: {
        pieces: [{ x: 4, y: 0, type: "blocker" }],
        walls: [],
        holes: [],
        portals: [],
        destination: { x: 3, y: 0 },
      },
      minMoves: 1,
    },
  );

  assertEquals(result, "/puzzles/p?hint=1");
});

test("getServerHintHref() hints from the Flash board under the variant", () => {
  const result = getServerHintHref(
    {
      slug: "p",
      moves: null,
      cursor: null,
      flash: true,
      level: null,
      hint: null,
    },
    {
      board: {
        pieces: [
          { x: 0, y: 5, type: "puck" },
          { x: 4, y: 0, type: "blocker" },
        ],
        walls: [],
        holes: [],
        portals: [],
        destination: { x: 3, y: 0 },
      },
      flashStart: [
        [
          { x: 0, y: 5 },
          { x: 0, y: 0 },
        ],
      ],
      minMoves: 2,
    },
  );

  assertEquals(
    result,
    "/puzzles/p?variant=flash&hint=1&hint_move=A1D1&hint_left=1",
  );
});

test("getServerHintHref() gives the same landing for the same board", () => {
  const first = getServerHintHref(
    {
      slug: "p",
      moves: null,
      cursor: null,
      flash: false,
      level: null,
      hint: null,
    },
    {
      board: {
        pieces: [
          { x: 0, y: 0, type: "puck" },
          { x: 4, y: 0, type: "blocker" },
        ],
        walls: [],
        holes: [],
        portals: [],
        destination: { x: 3, y: 0 },
      },
      minMoves: 1,
    },
  );

  const second = getServerHintHref(
    {
      slug: "p",
      moves: null,
      cursor: null,
      flash: false,
      level: null,
      hint: null,
    },
    {
      board: {
        pieces: [
          { x: 0, y: 0, type: "puck" },
          { x: 4, y: 0, type: "blocker" },
        ],
        walls: [],
        holes: [],
        portals: [],
        destination: { x: 3, y: 0 },
      },
      minMoves: 1,
    },
  );

  assertEquals(second, first);
});

test("getServerHintHref() marks no hint on a board too big to solve here", () => {
  const result = getServerHintHref(
    {
      slug: "p",
      moves: null,
      cursor: null,
      flash: false,
      level: null,
      hint: null,
    },
    {
      board: {
        pieces: [
          { x: 0, y: 0, type: "puck" },
          { x: 4, y: 0, type: "blocker" },
          ...Array.from({ length: 12 }, (_, x) => ({
            x,
            y: 5,
            type: "blocker" as const,
          })),
        ],
        walls: [],
        holes: [],
        portals: [],
        destination: { x: 3, y: 0 },
      },
      minMoves: 1,
    },
  );

  assertEquals(result, "/puzzles/p?hint=1&hint_none=1");
});

test("getHintLanding() spends a hint the browser found, without solving", () => {
  const result = getHintLanding(
    {
      slug: "p",
      moves: null,
      cursor: null,
      flash: false,
      level: null,
      hint: { move: "A1D1", left: "3" },
    },
    {
      board: {
        pieces: [],
        walls: [],
        holes: [],
        portals: [],
      },
      minMoves: 1,
    },
  );

  assertEquals(result, {
    href: "/puzzles/p?hint=1&hint_move=A1D1&hint_left=3",
    spent: true,
  });
});

test("getHintLanding() spends a hint the server found", () => {
  const result = getHintLanding(
    {
      slug: "p",
      moves: null,
      cursor: null,
      flash: false,
      level: null,
      hint: null,
    },
    {
      board: {
        pieces: [
          { x: 0, y: 0, type: "puck" },
          { x: 4, y: 0, type: "blocker" },
        ],
        walls: [],
        holes: [],
        portals: [],
        destination: { x: 3, y: 0 },
      },
      minMoves: 1,
    },
  );

  assertEquals(result.spent, true);
});

test("getHintLanding() keeps the hint when none was found", () => {
  const result = getHintLanding(
    {
      slug: "p",
      moves: null,
      cursor: null,
      flash: false,
      level: null,
      hint: null,
    },
    {
      board: {
        pieces: [{ x: 0, y: 0, type: "puck" }],
        walls: [],
        holes: [],
        portals: [],
        destination: { x: 3, y: 0 },
      },
      minMoves: 1,
    },
  );

  assertEquals(result, { href: "/puzzles/p?hint=1&hint_none=1", spent: false });
});

test("getHintLanding() keeps the hint when the board has no puck", () => {
  const result = getHintLanding(
    {
      slug: "p",
      moves: null,
      cursor: null,
      flash: false,
      level: null,
      hint: null,
    },
    {
      board: {
        pieces: [{ x: 4, y: 0, type: "blocker" }],
        walls: [],
        holes: [],
        portals: [],
        destination: { x: 3, y: 0 },
      },
      minMoves: 1,
    },
  );

  assertEquals(result.spent, false);
});

test("getServerHintHref() hints from a level's board", () => {
  const result = getServerHintHref(
    {
      slug: "p",
      moves: null,
      cursor: null,
      flash: false,
      level: "easy",
      hint: null,
    },
    {
      board: {
        pieces: [{ x: 0, y: 0, type: "puck" }],
        walls: [],
        holes: [],
        portals: [],
        destination: { x: 7, y: 7 },
      },
      easyStart: [
        [
          { x: 0, y: 0 },
          { x: 7, y: 0 },
        ],
      ],
      minMoves: 2,
    },
  );

  assertEquals(
    result,
    "/puzzles/p?level=easy&hint=1&hint_move=H1H8&hint_left=1",
  );
});

test("getServerHintHref() hints from the start without a search", () => {
  const result = getServerHintHref(
    {
      slug: "p",
      moves: null,
      cursor: null,
      flash: false,
      level: null,
      hint: null,
    },
    {
      board: {
        pieces: [{ x: 0, y: 0, type: "puck" }],
        walls: [],
        holes: [],
        portals: [],
        destination: { x: 7, y: 7 },
      },
      easyStart: [
        [
          { x: 0, y: 0 },
          { x: 7, y: 0 },
        ],
      ],
      minMoves: 2,
    },
    0,
  );

  assertEquals(result, "/puzzles/p?hint=1&hint_move=A1H1&hint_left=2");
});
