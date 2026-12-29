import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  decodeState,
  decodeStateOrEmpty,
  encodeState,
  getActiveHref,
  getBackLink,
  getStartOverHref,
  getCelebrationCloseHref,
  getHintCloseHref,
  getLevelCloseHref,
  getLevelOpenHref,
  isLevelPickerAsked,
  getHintNoneHref,
  getHintOpenHref,
  getHighscoreHref,
  getHintResultHref,
  getLevelParam,
  getMovesHref,
  getPage,
  getRedoHref,
  getReplaySpeed,
  getResetHref,
  isHintNone,
  isSameBoard,
  levelQuery,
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
    hint: {
      move: [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
      left: 3,
    },
  });

  assertEquals(result, "hint_move=A1H1&hint_left=3");
});

test("decodeState() should extract hint param", () => {
  const url = new URL("http://example.com?hint_move=A1H1&hint_left=3");
  const result = decodeState(url);

  assertEquals(result, {
    moves: [],
    active: undefined,
    cursor: 0,
    hint: {
      move: [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
      left: 3,
    },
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
  const result = getUndoHref("http://example.com/?moves=A1A6-F6&cursor=2", {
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
  const result = getUndoHref("http://example.com/?moves=A1A6&cursor=0", {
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
  const result = getRedoHref("http://example.com/?moves=A1A6-F6&cursor=0", {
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
  const result = getRedoHref("http://example.com/?moves=A1A6&cursor=1", {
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
      hint: {
        move: [
          { x: 1, y: 1 },
          { x: 1, y: 7 },
        ],
        left: 2,
      },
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
      hint: {
        move: [
          { x: 1, y: 1 },
          { x: 1, y: 7 },
        ],
        left: 2,
      },
    },
  );

  assertEquals(result.includes("hint_move=B2B8&hint_left=2"), true);
});

test("getUndoHref() should not include hint", () => {
  const result = getUndoHref(
    "http://example.com/?moves=A1A6&cursor=1&hint_move=B2B8&hint_left=2",
    {
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      cursor: 1,
      hint: {
        move: [
          { x: 1, y: 1 },
          { x: 1, y: 7 },
        ],
        left: 2,
      },
    },
  );

  assertEquals(result.includes("hint"), false);
});

test("getRedoHref() should not include hint", () => {
  const result = getRedoHref(
    "http://example.com/?moves=A1A6&cursor=0&hint_move=B2B8&hint_left=2",
    {
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      cursor: 0,
      hint: {
        move: [
          { x: 1, y: 1 },
          { x: 1, y: 7 },
        ],
        left: 2,
      },
    },
  );

  assertEquals(result.includes("hint"), false);
});

test("getResetHref() should remove all game params including hint", () => {
  const result = getResetHref(
    "http://example.com/?moves=A1A6&active=F1&cursor=1&hint=1&hint_move=B2B8&hint_left=2&other=kept",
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

test("getHintResultHref() puts the hinted move and the moves left in the URL", () => {
  const result = getHintResultHref(
    "http://example.com/puzzles/my-puzzle?moves=A1A6&hint=1",
    {
      move: [
        { x: 1, y: 1 },
        { x: 1, y: 7 },
      ],
      left: 4,
    },
  );

  assertEquals(
    result,
    "http://example.com/puzzles/my-puzzle?moves=A1A6&hint=1&hint_move=B2B8&hint_left=4",
  );
});

test("isSameBoard() ignores the hint and dialog params", () => {
  const result = isSameBoard(
    "http://example.com/p?moves=A1A6&hint=1",
    "http://example.com/p?moves=A1A6&hint_move=B2B8&hint_left=2",
  );

  assertEquals(result, true);
});

test("isSameBoard() is false once a move was played", () => {
  const result = isSameBoard(
    "http://example.com/p?moves=A1A6",
    "http://example.com/p?moves=A1A6-A6B6",
  );

  assertEquals(result, false);
});

test("getHintCloseHref() drops the dialog and keeps the hinted move", () => {
  const result = getHintCloseHref(
    "http://example.com/puzzles/my-puzzle?hint=1&hint_move=B2B8&hint_left=4",
  );

  assertEquals(
    result,
    "http://example.com/puzzles/my-puzzle?hint_move=B2B8&hint_left=4",
  );
});

test("getReplaySpeed() should return the replay_speed param", () => {
  assertEquals(getReplaySpeed("http://example.com/?replay_speed=1.6"), 1.6);
});

test("getPage() should return the page param", () => {
  assertEquals(getPage("http://example.com/?page=7"), 7);
});

test("decodeStateOrEmpty: moves that don't decode give no state", () => {
  const result = decodeStateOrEmpty("https://skub.app/puzzles/x?moves=garbage");

  assertEquals(result, { moves: [], cursor: 0 });
});

test("getHintNoneHref() marks the board as searched with no hint", () => {
  const result = getHintNoneHref("http://example.com/p?moves=A1A6&hint=1");

  assertEquals(result, "http://example.com/p?moves=A1A6&hint=1&hint_none=1");
});

test("isHintNone() is true on a marked URL", () => {
  const result = isHintNone("http://example.com/p?hint=1&hint_none=1");

  assertEquals(result, true);
});

test("isHintNone() is false on a bare URL", () => {
  const result = isHintNone("http://example.com/p?hint=1");

  assertEquals(result, false);
});

test("getHintCloseHref() drops the no-hint marker", () => {
  const result = getHintCloseHref("http://example.com/p?hint=1&hint_none=1");

  assertEquals(result, "http://example.com/p");
});

test("getResetHref() drops the no-hint marker", () => {
  const result = getResetHref("http://example.com/p?hint=1&hint_none=1");

  assertEquals(result, "http://example.com/p");
});

test("getHintOpenHref() opens the hint on the same board", () => {
  const result = getHintOpenHref("http://example.com/p?moves=A1A6&cursor=1");

  assertEquals(result, "http://example.com/p?moves=A1A6&cursor=1&hint=1");
});

test("getHintOpenHref() drops a dialog left in the URL", () => {
  const result = getHintOpenHref("http://example.com/p?dialog=level");

  assertEquals(result, "http://example.com/p?hint=1");
});

test("getCelebrationCloseHref() keeps the solved board", () => {
  const result = getCelebrationCloseHref(
    "https://skub.app/puzzles/alice?moves=abc",
  );

  assertEquals(result, "https://skub.app/puzzles/alice?moves=abc&closed=1");
});

test("getMovesHref() keeps the level", () => {
  const result = getMovesHref(
    [
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
    ],
    { href: "http://x/puzzles/karla?level=easy", moves: [], cursor: 0 },
  );

  assertEquals(new URL(result).searchParams.get("level"), "easy");
});

test("getUndoHref() keeps the level", () => {
  const result = getUndoHref("http://x/puzzles/karla?level=medium&moves=A1A6", {
    moves: [],
    cursor: 1,
  });

  assertEquals(new URL(result).searchParams.get("level"), "medium");
});

test("getUndoHref() keeps the Flash variant", () => {
  const result = getUndoHref(
    "http://x/puzzles/karla?variant=flash&moves=A1A6",
    {
      moves: [],
      cursor: 1,
    },
  );

  assertEquals(new URL(result).searchParams.get("variant"), "flash");
});

test("getUndoHref() keeps an unrelated param", () => {
  const result = getUndoHref("http://x/puzzles/karla?other=kept&moves=A1A6", {
    moves: [],
    cursor: 1,
  });

  assertEquals(new URL(result).searchParams.get("other"), "kept");
});

test("getRedoHref() keeps the Flash variant", () => {
  const result = getRedoHref(
    "http://x/puzzles/karla?variant=flash&moves=A1A6",
    {
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      cursor: 0,
    },
  );

  assertEquals(new URL(result).searchParams.get("variant"), "flash");
});

test("getResetHref() keeps the level", () => {
  const result = getResetHref("http://x/puzzles/karla?level=easy&moves=a");

  assertEquals(new URL(result).search, "?level=easy");
});

test("isSameBoard() tells levels apart", () => {
  const result = isSameBoard(
    "http://x/puzzles/karla?level=easy",
    "http://x/puzzles/karla?level=medium",
  );

  assertEquals(result, false);
});

test("getLevelParam() reads a level", () => {
  const result = getLevelParam(new URLSearchParams("level=medium"));

  assertEquals(result, "medium");
});

test("getLevelParam() ignores an unknown level", () => {
  const result = getLevelParam(new URLSearchParams("level=insane"));

  assertEquals(result, null);
});

test("levelQuery() is the level's query", () => {
  const result = levelQuery("easy");

  assertEquals(result, "?level=easy");
});

test("levelQuery() is empty with no level", () => {
  const result = levelQuery(null);

  assertEquals(result, "");
});

test("getResetHref() drops saved", () => {
  const result = getResetHref("http://x/puzzles/karla?moves=a&saved=1");

  assertEquals(new URL(result).search, "");
});

test("the week's board without an asked level is the bare high score", () => {
  const result = getHighscoreHref("week", null);

  assertEquals(result, "/highscore");
});

test("an all-time board link keeps the period and the level", () => {
  const result = getHighscoreHref("all", "easy");

  assertEquals(result, "/highscore?period=all&level=easy");
});

test("getBackLink() goes to the puzzle's day in the archive", () => {
  const result = getBackLink("/puzzles?date=2026-01-02");

  assertEquals(result, {
    href: "/puzzles?date=2026-01-02",
    label: "Go to puzzles",
  });
});

test("getBackLink() goes home without an archive day", () => {
  const result = getBackLink(null);

  assertEquals(result, { href: "/", label: "Go to home" });
});

test("getStartOverHref() drops the moves and the reported error", () => {
  const result = getStartOverHref(
    "https://skub.app/puzzles/x?level=hard&moves=a&error=b",
  );

  assertEquals(result, "https://skub.app/puzzles/x?level=hard");
});

test("getLevelOpenHref() asks for the picker, moves kept", () => {
  const result = getLevelOpenHref("https://skub.app/puzzles/x?moves=A1A8");

  assertEquals(result, "https://skub.app/puzzles/x?moves=A1A8&dialog=level");
});

test("getLevelOpenHref() drops an open hint", () => {
  const result = getLevelOpenHref("https://skub.app/puzzles/x?hint=1");

  assertEquals(result, "https://skub.app/puzzles/x?dialog=level");
});

test("getLevelCloseHref() returns to the same board", () => {
  const result = getLevelCloseHref(
    "https://skub.app/puzzles/x?moves=A1A8&dialog=level",
  );

  assertEquals(result, "https://skub.app/puzzles/x?moves=A1A8");
});

test("getLevelCloseHref() drops a hint the URL asked for", () => {
  const result = getLevelCloseHref(
    "https://skub.app/puzzles/x?dialog=level&hint=1",
  );

  assertEquals(result, "https://skub.app/puzzles/x");
});

test("isLevelPickerAsked() reads ?dialog=level", () => {
  const result = isLevelPickerAsked(
    new URL("https://skub.app/puzzles/x?dialog=level"),
  );

  assertEquals(result, true);
});

test("decodeState: a missing cursor is the end of the moves", () => {
  const result = decodeState("https://skub.app/puzzles/x?moves=A1A6-C3C8");

  assertEquals(result.cursor, 2);
});

test("decodeState: cursor=0 is no moves played", () => {
  const result = decodeState(
    "https://skub.app/puzzles/x?moves=A1A6-C3C8&cursor=0",
  );

  assertEquals(result.cursor, 0);
});

test("decodeState: a cursor that isn't a number is ignored", () => {
  const result = decodeState("https://skub.app/puzzles/x?moves=A1A6&cursor=x");

  assertEquals(result.cursor, 1);
});

test("encodeState: a state without moves has no cursor", () => {
  const result = encodeState({ moves: [], cursor: 0 });

  assertEquals(result, "");
});
