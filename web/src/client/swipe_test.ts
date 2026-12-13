import { assertEquals } from "@std/assert";
import { expect, test } from "bun:test";

import {
  findNearestPiece,
  getMoveSpeed,
  getSwipeDirection,
  readSwipe,
} from "@/client/swipe.ts";

test("readSwipe() reads a fast drag to the right as a swipe right", () => {
  const result = readSwipe(
    [
      { x: 110, y: 100, time: 16 },
      { x: 140, y: 100, time: 32 },
      { x: 180, y: 100, time: 48 },
    ],
    { x: 180, y: 100, time: 60 },
  );

  assertEquals(result, { direction: "right", velocity: 2.5 });
});

test("readSwipe() needs at least three moves", () => {
  const result = readSwipe(
    [
      { x: 140, y: 100, time: 16 },
      { x: 180, y: 100, time: 32 },
    ],
    { x: 180, y: 100, time: 40 },
  );

  assertEquals(result, null);
});

test("readSwipe() still swipes when lifted exactly 100ms after the last move", () => {
  const result = readSwipe(
    [
      { x: 110, y: 100, time: 16 },
      { x: 140, y: 100, time: 32 },
      { x: 180, y: 100, time: 48 },
    ],
    { x: 180, y: 100, time: 148 },
  );

  assertEquals(result, { direction: "right", velocity: 2.5 });
});

test("readSwipe() drops the swipe when the finger rests over 100ms before lifting", () => {
  const result = readSwipe(
    [
      { x: 110, y: 100, time: 16 },
      { x: 140, y: 100, time: 32 },
      { x: 180, y: 100, time: 48 },
    ],
    { x: 180, y: 100, time: 149 },
  );

  assertEquals(result, null);
});

test("readSwipe() swipes at exactly the escape velocity", () => {
  const result = readSwipe(
    [
      { x: 102, y: 100, time: 16 },
      { x: 106, y: 100, time: 32 },
      { x: 110, y: 100, time: 48 },
    ],
    { x: 110, y: 100, time: 60 },
  );

  assertEquals(result, { direction: "right", velocity: 0.25 });
});

test("readSwipe() ignores a final stretch slower than the escape velocity", () => {
  const result = readSwipe(
    [
      { x: 180, y: 100, time: 16 },
      { x: 260, y: 100, time: 32 },
      { x: 263, y: 100, time: 48 },
    ],
    { x: 263, y: 100, time: 60 },
  );

  assertEquals(result, null);
});

test("readSwipe() takes the direction from the final stretch, not the whole drag", () => {
  const result = readSwipe(
    [
      { x: 200, y: 100, time: 16 },
      { x: 300, y: 100, time: 32 },
      { x: 300, y: 140, time: 48 },
    ],
    { x: 300, y: 140, time: 60 },
  );

  assertEquals(result, { direction: "down", velocity: 2.5 });
});

test("readSwipe() measures velocity against the last move with a different timestamp", () => {
  const result = readSwipe(
    [
      { x: 110, y: 100, time: 16 },
      { x: 140, y: 100, time: 32 },
      { x: 160, y: 100, time: 48 },
      { x: 180, y: 100, time: 48 },
    ],
    { x: 180, y: 100, time: 60 },
  );

  assertEquals(result, { direction: "right", velocity: 2.5 });
});

test("readSwipe() is no swipe when every move shares one timestamp", () => {
  const result = readSwipe(
    [
      { x: 110, y: 100, time: 16 },
      { x: 140, y: 100, time: 16 },
      { x: 180, y: 100, time: 16 },
    ],
    { x: 180, y: 100, time: 20 },
  );

  assertEquals(result, null);
});

test("getSwipeDirection() reads a drag upwards as up", () => {
  const result = getSwipeDirection(0, -30);

  expect(result).toBe("up");
});

test("getSwipeDirection() reads a drag to the left as left", () => {
  const result = getSwipeDirection(-30, 0);

  expect(result).toBe("left");
});

test("getSwipeDirection() reads a drag downwards as down", () => {
  const result = getSwipeDirection(0, 30);

  expect(result).toBe("down");
});

test("getSwipeDirection() resolves an exact up-right diagonal to up", () => {
  const result = getSwipeDirection(30, -30);

  expect(result).toBe("up");
});

test("getSwipeDirection() resolves an exact down-right diagonal to right", () => {
  const result = getSwipeDirection(30, 30);

  expect(result).toBe("right");
});

test("getSwipeDirection() resolves an exact down-left diagonal to down", () => {
  const result = getSwipeDirection(-30, 30);

  expect(result).toBe("down");
});

test("getSwipeDirection() resolves an exact up-left diagonal to left", () => {
  const result = getSwipeDirection(-30, -30);

  expect(result).toBe("left");
});

test("findNearestPiece() picks the piece under the point", () => {
  const result = findNearestPiece({ x: 2.5, y: 2.5 }, [{ x: 2, y: 2 }]);

  assertEquals(result, { x: 2, y: 2 });
});

test("findNearestPiece() picks a piece up to a cell away", () => {
  const result = findNearestPiece({ x: 3.5, y: 2.5 }, [{ x: 2, y: 2 }]);

  assertEquals(result, { x: 2, y: 2 });
});

test("findNearestPiece() finds none further than a cell from every piece", () => {
  const result = findNearestPiece({ x: 3.6, y: 2.5 }, [{ x: 2, y: 2 }]);

  assertEquals(result, null);
});

test("findNearestPiece() picks the closer of two pieces", () => {
  const result = findNearestPiece({ x: 2.6, y: 0.5 }, [
    { x: 0, y: 0 },
    { x: 2, y: 0 },
  ]);

  assertEquals(result, { x: 2, y: 0 });
});

test("getMoveSpeed() takes the slide's length over the swipe's speed", () => {
  const result = getMoveSpeed(
    { x: 0, y: 0 },
    { x: 4, y: 0 },
    { velocity: 1, cellSize: 50 },
  );

  expect(result).toBe(200);
});

test("getMoveSpeed() measures a vertical slide too", () => {
  const result = getMoveSpeed(
    { x: 0, y: 0 },
    { x: 0, y: 4 },
    { velocity: 1, cellSize: 50 },
  );

  expect(result).toBe(200);
});

test("getMoveSpeed() caps a flick at 3 px/ms", () => {
  const result = getMoveSpeed(
    { x: 0, y: 0 },
    { x: 6, y: 0 },
    { velocity: 10, cellSize: 50 },
  );

  expect(result).toBe(100);
});

test("getMoveSpeed() floors a slow swipe at 0.5 px/ms", () => {
  const result = getMoveSpeed(
    { x: 0, y: 0 },
    { x: 2, y: 0 },
    { velocity: 0.1, cellSize: 50 },
  );

  expect(result).toBe(200);
});

test("getMoveSpeed() is never under 50ms", () => {
  const result = getMoveSpeed(
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { velocity: 3, cellSize: 20 },
  );

  expect(result).toBe(50);
});
