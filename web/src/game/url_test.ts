import { assertEquals, assertThrows } from "@std/assert";
import { test } from "bun:test";

import {
  decodeState,
  decodeStateOrEmpty,
  encodeState,
  getActiveHref,
  getDifficulty,
  getFlashCloseHref,
  getFlashDialogHref,
  getFlashHref,
  getHintHref,
  getMovesHref,
  getPage,
  getRedoHref,
  getReplaySpeed,
  getResetHref,
  getUndoHref,
} from "@/game/url.ts";

test("encodeState() should add all params", () => {
  const result = encodeState({
    moves: [
      [
        { x: 0, y: 0 },
        { x: 0, y: 5 },
      ],
    ],
    active: { x: 5, y: 0 },
    cursor: 3,
  });

  assertEquals(result, "moves=A1A6&active=F1&cursor=3");
});

test("decodeState() should extract all params", () => {
  const url = new URL("http://example.com");
  url.search = "?moves=F6F3&active=H8&cursor=0";
  const result = decodeState(url);

  assertEquals(result, {
    moves: [
      [
        { x: 5, y: 5 },
        { x: 5, y: 2 },
      ],
    ],
    active: { x: 7, y: 7 },
    cursor: 0,
    hint: undefined,
  });
});

test("encodeState() should include hint param", () => {
  const result = encodeState({
    moves: [],
    hint: [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
  });

  assertEquals(result, "hint=A1H1");
});

test("decodeState() should extract hint param", () => {
  const url = new URL("http://example.com?hint=A1H1");
  const result = decodeState(url);

  assertEquals(result, {
    moves: [],
    active: undefined,
    cursor: undefined,
    hint: [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
  });
});

test("getMovesHref() should append move and update cursor", () => {
  const result = getMovesHref(
    [
      [
        { x: 0, y: 0 },
        { x: 0, y: 5 },
      ],
    ],
    {
      href: "http://example.com",
      moves: [],
      cursor: 0,
    },
  );

  assertEquals(result, "http://example.com/?moves=A1A6&active=A6&cursor=1");
});

test("getMovesHref() should truncate moves at cursor position", () => {
  const result = getMovesHref(
    [
      [
        { x: 2, y: 2 },
        { x: 2, y: 7 },
      ],
    ],
    {
      href: "http://example.com",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
        [
          { x: 0, y: 5 },
          { x: 5, y: 5 },
        ],
      ],
      cursor: 1,
    },
  );

  assertEquals(
    result,
    "http://example.com/?moves=A1A6-C3C8&active=C8&cursor=2",
  );
});

test("getActiveHref() should set active position", () => {
  const result = getActiveHref(
    { x: 3, y: 4 },
    {
      href: "http://example.com",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      cursor: 1,
    },
  );

  assertEquals(result, "http://example.com/?moves=A1A6&active=D5&cursor=1");
});

test("getUndoHref() should decrement cursor", () => {
  const result = getUndoHref("http://example.com", {
    moves: [
      [
        { x: 0, y: 0 },
        { x: 0, y: 5 },
      ],
      [
        { x: 0, y: 5 },
        { x: 5, y: 5 },
      ],
    ],
    cursor: 2,
  });

  assertEquals(result, "http://example.com/?moves=A1A6-F6&cursor=1");
});

test("getUndoHref() should not go below zero", () => {
  const result = getUndoHref("http://example.com", {
    moves: [
      [
        { x: 0, y: 0 },
        { x: 0, y: 5 },
      ],
    ],
    cursor: 0,
  });

  assertEquals(result, "http://example.com/?moves=A1A6&cursor=0");
});

test("getRedoHref() should increment cursor", () => {
  const result = getRedoHref("http://example.com", {
    moves: [
      [
        { x: 0, y: 0 },
        { x: 0, y: 5 },
      ],
      [
        { x: 0, y: 5 },
        { x: 5, y: 5 },
      ],
    ],
    cursor: 0,
  });

  assertEquals(result, "http://example.com/?moves=A1A6-F6&cursor=1");
});

test("getRedoHref() should not exceed moves length", () => {
  const result = getRedoHref("http://example.com", {
    moves: [
      [
        { x: 0, y: 0 },
        { x: 0, y: 5 },
      ],
    ],
    cursor: 1,
  });

  assertEquals(result, "http://example.com/?moves=A1A6&cursor=1");
});

test("getMovesHref() should not include hint", () => {
  const result = getMovesHref(
    [
      [
        { x: 0, y: 0 },
        { x: 0, y: 5 },
      ],
    ],
    {
      href: "http://example.com",
      moves: [],
      cursor: 0,
      hint: [
        { x: 1, y: 1 },
        { x: 1, y: 7 },
      ],
    },
  );

  assertEquals(result.includes("hint"), false);
});

test("getActiveHref() should preserve hint", () => {
  const result = getActiveHref(
    { x: 3, y: 4 },
    {
      href: "http://example.com",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      cursor: 1,
      hint: [
        { x: 1, y: 1 },
        { x: 1, y: 7 },
      ],
    },
  );

  assertEquals(result.includes("hint=B2B8"), true);
});

test("getUndoHref() should not include hint", () => {
  const result = getUndoHref("http://example.com", {
    moves: [
      [
        { x: 0, y: 0 },
        { x: 0, y: 5 },
      ],
    ],
    cursor: 1,
    hint: [
      { x: 1, y: 1 },
      { x: 1, y: 7 },
    ],
  });

  assertEquals(result.includes("hint"), false);
});

test("getRedoHref() should not include hint", () => {
  const result = getRedoHref("http://example.com", {
    moves: [
      [
        { x: 0, y: 0 },
        { x: 0, y: 5 },
      ],
    ],
    cursor: 0,
    hint: [
      { x: 1, y: 1 },
      { x: 1, y: 7 },
    ],
  });

  assertEquals(result.includes("hint"), false);
});

test("getResetHref() should remove all game params including hint", () => {
  const result = getResetHref(
    "http://example.com/?moves=A1A6&active=F1&cursor=1&hint=B2B8&other=kept",
  );

  assertEquals(result, "http://example.com/?other=kept");
});

test("getResetHref() should preserve pathname", () => {
  const result = getResetHref(
    "http://example.com/puzzles/my-puzzle?moves=A1A6&cursor=1",
  );

  assertEquals(result, "http://example.com/puzzles/my-puzzle");
});

test("getResetHref() should return clean URL when only game params exist", () => {
  const result = getResetHref(
    "http://example.com/?moves=A1A6&active=F1&cursor=2",
  );

  assertEquals(result, "http://example.com/");
});

test("getHintHref() should rewrite pathname to hint route", () => {
  const result = getHintHref(
    "http://example.com/puzzles/my-puzzle?moves=A1A6&cursor=1",
  );

  assertEquals(
    result,
    "http://example.com/puzzles/my-puzzle/hint?moves=A1A6&cursor=1",
  );
});

test("getHintHref() should throw when URL has no puzzle slug", () => {
  assertThrows(() => getHintHref("http://example.com/other/path"));
});

test("getFlashHref() should point at the flash route without game state", () => {
  const result = getFlashHref(
    "http://example.com/puzzles/my-puzzle?moves=A1A6&cursor=1&dialog=flash",
  );

  assertEquals(result, "http://example.com/puzzles/my-puzzle/flash");
});

test("getReplaySpeed() should return the replay_speed param", () => {
  assertEquals(getReplaySpeed("http://example.com/?replay_speed=1.6"), 1.6);
});

test("getDifficulty() should return multiple values", () => {
  assertEquals(getDifficulty("http://example.com/?difficulty=medium,hard"), [
    "medium",
    "hard",
  ]);
});

test("getDifficulty() should return null when empty", () => {
  assertEquals(getDifficulty("http://example.com/?difficulty=not-easy"), null);
});

test("getPage() should return the page param", () => {
  assertEquals(getPage("http://example.com/?page=7"), 7);
});

test("decodeStateOrEmpty: moves that don't decode give no state", () => {
  const result = decodeStateOrEmpty("https://skub.app/puzzles/x?moves=garbage");

  assertEquals(result, { moves: [] });
});

test("getFlashDialogHref() opens the dialog on the same board", () => {
  const result = getFlashDialogHref(
    "https://skub.app/puzzles/alice?moves=abc&variant=flash",
  );

  assertEquals(
    result,
    "https://skub.app/puzzles/alice?moves=abc&variant=flash&flash=1",
  );
});

test("getFlashCloseHref() closes the dialog on the same board", () => {
  const result = getFlashCloseHref(
    "https://skub.app/puzzles/alice?moves=abc&flash=1",
  );

  assertEquals(result, "https://skub.app/puzzles/alice?moves=abc");
});

test("getResetHref() closes the Flash dialog", () => {
  const result = getResetHref("https://skub.app/puzzles/alice?flash=1");

  assertEquals(result, "https://skub.app/puzzles/alice");
});
