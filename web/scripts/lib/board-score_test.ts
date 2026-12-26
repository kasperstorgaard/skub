import { assertAlmostEquals, assertEquals } from "@std/assert";
import { test } from "bun:test";

import { boardScore, worstRoute } from "./board-score.ts";

test("boardScore(): the mean of the route scores", () => {
  const still = {
    stopWeighted: 0,
    pieceUsage: 0,
    wallUtilization: 0,
    reversals: 0,
    searchProfile: 0,
    clumping: 0,
    emptyRegion: 0,
    wallSymmetry: 0,
    isolationGap: 0,
    nearMissCount: 0,
    setupRatio: 0,
    coverage: 0,
    totalDistance: 0,
    deception: 0,
    crossTrailOverlap: 0,
    pointlessClearance: 0,
    sameDirectionRepeat: 0,
    uniqueSolutions: 0,
    puckPathVariety: 0,
    openingSetup: 0,
    deadSpace: 0,
    firstMovePrecision: 0,
  };
  const ctx = { minMoves: 4, blockers: 2 };
  const routes = [
    { ...still, searchProfile: 1 },
    { ...still, searchProfile: 1, wallUtilization: 1 },
  ];

  const result = boardScore({ ctx, routes });

  assertAlmostEquals(result, 0.3);
});

test("worstRoute(): the lowest route score", () => {
  const still = {
    stopWeighted: 0,
    pieceUsage: 0,
    wallUtilization: 0,
    reversals: 0,
    searchProfile: 0,
    clumping: 0,
    emptyRegion: 0,
    wallSymmetry: 0,
    isolationGap: 0,
    nearMissCount: 0,
    setupRatio: 0,
    coverage: 0,
    totalDistance: 0,
    deception: 0,
    crossTrailOverlap: 0,
    pointlessClearance: 0,
    sameDirectionRepeat: 0,
    uniqueSolutions: 0,
    puckPathVariety: 0,
    openingSetup: 0,
    deadSpace: 0,
    firstMovePrecision: 0,
  };
  const ctx = { minMoves: 4, blockers: 2 };
  const routes = [
    { ...still, searchProfile: 1 },
    { ...still, searchProfile: 1, wallUtilization: 1 },
  ];

  const result = worstRoute({ ctx, routes });

  assertEquals(result, 0.2);
});
