import { assertEquals } from "@std/assert";
import { expect, test } from "bun:test";

import {
  calculateMoveSpeed,
  findNearestPiece,
  readGesture,
} from "@/client/swipe.ts";

test("readGesture() reads a fast drag to the right as a swipe right", () => {
  const result = readGesture({
    start: { x: 100, y: 100, time: 0 },
    moves: [
      { x: 110, y: 100, time: 16 },
      { x: 140, y: 100, time: 32 },
      { x: 180, y: 100, time: 48 },
    ],
    end: { x: 180, y: 100, time: 60 },
    region: { left: 0, top: 0, width: 440, height: 440 },
  });

  assertEquals(result, {
    swipe: { direction: "right", velocity: 2.5 },
    isTap: false,
  });
});

test("readGesture() reads a fast drag upwards as a swipe up", () => {
  const result = readGesture({
    start: { x: 100, y: 300, time: 0 },
    moves: [
      { x: 100, y: 290, time: 16 },
      { x: 100, y: 260, time: 32 },
      { x: 100, y: 220, time: 48 },
    ],
    end: { x: 100, y: 220, time: 60 },
    region: { left: 0, top: 0, width: 440, height: 440 },
  });

  assertEquals(result.swipe, { direction: "up", velocity: 2.5 });
});

test("readGesture() needs at least three moves for a swipe", () => {
  const result = readGesture({
    start: { x: 100, y: 100, time: 0 },
    moves: [
      { x: 140, y: 100, time: 16 },
      { x: 180, y: 100, time: 32 },
    ],
    end: { x: 180, y: 100, time: 40 },
    region: { left: 0, top: 0, width: 440, height: 440 },
  });

  assertEquals(result.swipe, null);
});

test("readGesture() still swipes when lifted exactly 100ms after the last move", () => {
  const result = readGesture({
    start: { x: 100, y: 100, time: 0 },
    moves: [
      { x: 110, y: 100, time: 16 },
      { x: 140, y: 100, time: 32 },
      { x: 180, y: 100, time: 48 },
    ],
    end: { x: 180, y: 100, time: 148 },
    region: { left: 0, top: 0, width: 440, height: 440 },
  });

  assertEquals(result.swipe, { direction: "right", velocity: 2.5 });
});

test("readGesture() drops the swipe when the finger rests over 100ms before lifting", () => {
  const result = readGesture({
    start: { x: 100, y: 100, time: 0 },
    moves: [
      { x: 110, y: 100, time: 16 },
      { x: 140, y: 100, time: 32 },
      { x: 180, y: 100, time: 48 },
    ],
    end: { x: 180, y: 100, time: 149 },
    region: { left: 0, top: 0, width: 440, height: 440 },
  });

  assertEquals(result.swipe, null);
});

test("readGesture() swipes at exactly the escape velocity", () => {
  const result = readGesture({
    start: { x: 100, y: 100, time: 0 },
    moves: [
      { x: 102, y: 100, time: 16 },
      { x: 106, y: 100, time: 32 },
      { x: 110, y: 100, time: 48 },
    ],
    end: { x: 110, y: 100, time: 60 },
    region: { left: 0, top: 0, width: 440, height: 440 },
  });

  assertEquals(result.swipe, { direction: "right", velocity: 0.25 });
});

test("readGesture() ignores a final segment slower than the escape velocity", () => {
  const result = readGesture({
    start: { x: 100, y: 100, time: 0 },
    moves: [
      { x: 180, y: 100, time: 16 },
      { x: 260, y: 100, time: 32 },
      { x: 263, y: 100, time: 48 },
    ],
    end: { x: 263, y: 100, time: 60 },
    region: { left: 0, top: 0, width: 440, height: 440 },
  });

  assertEquals(result.swipe, null);
});

test("readGesture() takes the direction from the final segment, not the whole drag", () => {
  const result = readGesture({
    start: { x: 100, y: 100, time: 0 },
    moves: [
      { x: 200, y: 100, time: 16 },
      { x: 300, y: 100, time: 32 },
      { x: 300, y: 140, time: 48 },
    ],
    end: { x: 300, y: 140, time: 60 },
    region: { left: 0, top: 0, width: 440, height: 440 },
  });

  assertEquals(result.swipe, { direction: "down", velocity: 2.5 });
});

test("readGesture() resolves an exact up-right diagonal to up", () => {
  const result = readGesture({
    start: { x: 100, y: 300, time: 0 },
    moves: [
      { x: 110, y: 290, time: 16 },
      { x: 130, y: 270, time: 32 },
      { x: 160, y: 240, time: 48 },
    ],
    end: { x: 160, y: 240, time: 60 },
    region: { left: 0, top: 0, width: 440, height: 440 },
  });

  assertEquals(result.swipe?.direction, "up");
});

test("readGesture() resolves an exact down-right diagonal to right", () => {
  const result = readGesture({
    start: { x: 100, y: 100, time: 0 },
    moves: [
      { x: 110, y: 110, time: 16 },
      { x: 130, y: 130, time: 32 },
      { x: 160, y: 160, time: 48 },
    ],
    end: { x: 160, y: 160, time: 60 },
    region: { left: 0, top: 0, width: 440, height: 440 },
  });

  assertEquals(result.swipe?.direction, "right");
});

test("readGesture() measures velocity against the last move with a different timestamp", () => {
  const result = readGesture({
    start: { x: 100, y: 100, time: 0 },
    moves: [
      { x: 110, y: 100, time: 16 },
      { x: 140, y: 100, time: 32 },
      { x: 160, y: 100, time: 48 },
      { x: 180, y: 100, time: 48 },
    ],
    end: { x: 180, y: 100, time: 60 },
    region: { left: 0, top: 0, width: 440, height: 440 },
  });

  assertEquals(result.swipe, { direction: "right", velocity: 2.5 });
});

test("readGesture() reads a quick touch without movement as a tap", () => {
  const result = readGesture({
    start: { x: 100, y: 100, time: 0 },
    moves: [],
    end: { x: 100, y: 100, time: 80 },
    region: { left: 0, top: 0, width: 440, height: 440 },
  });

  assertEquals(result, { swipe: null, isTap: true });
});

test("readGesture() still taps when lifted exactly 300ms after touching down", () => {
  const result = readGesture({
    start: { x: 100, y: 100, time: 0 },
    moves: [],
    end: { x: 100, y: 100, time: 300 },
    region: { left: 0, top: 0, width: 440, height: 440 },
  });

  assertEquals(result.isTap, true);
});

test("readGesture() does not tap when held longer than 300ms", () => {
  const result = readGesture({
    start: { x: 100, y: 100, time: 0 },
    moves: [],
    end: { x: 100, y: 100, time: 301 },
    region: { left: 0, top: 0, width: 440, height: 440 },
  });

  assertEquals(result.isTap, false);
});

test("readGesture() still taps when each step moves at most 10px", () => {
  const result = readGesture({
    start: { x: 100, y: 100, time: 0 },
    moves: [
      { x: 110, y: 90, time: 16 },
      { x: 120, y: 80, time: 32 },
    ],
    end: { x: 120, y: 80, time: 60 },
    region: { left: 0, top: 0, width: 440, height: 440 },
  });

  assertEquals(result.isTap, true);
});

test("readGesture() does not tap when one step moves over 10px", () => {
  const result = readGesture({
    start: { x: 100, y: 100, time: 0 },
    moves: [{ x: 111, y: 100, time: 16 }],
    end: { x: 111, y: 100, time: 60 },
    region: { left: 0, top: 0, width: 440, height: 440 },
  });

  assertEquals(result.isTap, false);
});

test("readGesture() reads a quick small flick as both a swipe and a tap", () => {
  const result = readGesture({
    start: { x: 100, y: 100, time: 0 },
    moves: [
      { x: 105, y: 100, time: 16 },
      { x: 110, y: 100, time: 32 },
      { x: 115, y: 100, time: 48 },
    ],
    end: { x: 115, y: 100, time: 60 },
    region: { left: 0, top: 0, width: 440, height: 440 },
  });

  assertEquals(result, {
    swipe: { direction: "right", velocity: 0.3125 },
    isTap: true,
  });
});

test("readGesture() drops the result when a move leaves the region", () => {
  const result = readGesture({
    start: { x: 380, y: 100, time: 0 },
    moves: [
      { x: 400, y: 100, time: 16 },
      { x: 440, y: 100, time: 32 },
      { x: 480, y: 100, time: 48 },
    ],
    end: { x: 480, y: 100, time: 60 },
    region: { left: 0, top: 0, width: 440, height: 440 },
  });

  assertEquals(result, { swipe: null, isTap: false });
});

test("findNearestPiece() picks the piece under the touch", () => {
  const result = findNearestPiece({
    touchX: 125,
    touchY: 125,
    boardRect: { left: 0, top: 0 },
    pieces: [{ x: 2, y: 2 }],
    cellSize: 50,
  });

  assertEquals(result, { x: 2, y: 2 });
});

test("findNearestPiece() picks a piece up to a cell away", () => {
  const result = findNearestPiece({
    touchX: 175,
    touchY: 125,
    boardRect: { left: 0, top: 0 },
    pieces: [{ x: 2, y: 2 }],
    cellSize: 50,
  });

  assertEquals(result, { x: 2, y: 2 });
});

test("findNearestPiece() finds none further than a cell from every piece", () => {
  const result = findNearestPiece({
    touchX: 180,
    touchY: 125,
    boardRect: { left: 0, top: 0 },
    pieces: [{ x: 2, y: 2 }],
    cellSize: 50,
  });

  assertEquals(result, null);
});

test("findNearestPiece() picks the closer of two pieces", () => {
  const result = findNearestPiece({
    touchX: 130,
    touchY: 25,
    boardRect: { left: 0, top: 0 },
    pieces: [
      { x: 0, y: 0 },
      { x: 2, y: 0 },
    ],
    cellSize: 50,
  });

  assertEquals(result, { x: 2, y: 0 });
});

test("findNearestPiece() measures from the board's corner", () => {
  const result = findNearestPiece({
    touchX: 125,
    touchY: 225,
    boardRect: { left: 100, top: 200 },
    pieces: [{ x: 0, y: 0 }],
    cellSize: 50,
  });

  assertEquals(result, { x: 0, y: 0 });
});

test("calculateMoveSpeed() takes the slide's length over the swipe's speed", () => {
  const result = calculateMoveSpeed(
    { x: 0, y: 0 },
    { x: 4, y: 0 },
    { velocity: 1, cellSize: 50 },
  );

  expect(result).toBe(200);
});

test("calculateMoveSpeed() measures a vertical slide too", () => {
  const result = calculateMoveSpeed(
    { x: 0, y: 0 },
    { x: 0, y: 4 },
    { velocity: 1, cellSize: 50 },
  );

  expect(result).toBe(200);
});

test("calculateMoveSpeed() caps a flick at 3 px/ms", () => {
  const result = calculateMoveSpeed(
    { x: 0, y: 0 },
    { x: 6, y: 0 },
    { velocity: 10, cellSize: 50 },
  );

  expect(result).toBe(100);
});

test("calculateMoveSpeed() floors a slow swipe at 0.5 px/ms", () => {
  const result = calculateMoveSpeed(
    { x: 0, y: 0 },
    { x: 2, y: 0 },
    { velocity: 0.1, cellSize: 50 },
  );

  expect(result).toBe(200);
});

test("calculateMoveSpeed() is never under 50ms", () => {
  const result = calculateMoveSpeed(
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { velocity: 3, cellSize: 20 },
  );

  expect(result).toBe(50);
});
