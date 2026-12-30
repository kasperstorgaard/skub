// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { routeMeasures, stepCounts } from "./along-route.ts";

test("counts solutions and routes by moves over the remaining optimum", () => {
  const kept = [
    { length: 3, route: true },
    { length: 4, route: false },
    { length: 4, route: true },
    { length: 6, route: false },
  ];

  const result = stepCounts(kept, 3);

  assertEquals(result, { solutions: [1, 2, 0, 1], routes: [1, 1, 0, 0] });
});

test("richness is the mean over steps of the log of one plus all routes", () => {
  const steps = [
    { solutions: [1, 1, 1, 0], routes: [1, 1, 1, 0] },
    { solutions: [1, 0, 0, 0], routes: [1, 0, 0, 0] },
  ];

  const result = routeMeasures(steps).richness;

  assertEquals(result, (Math.log(4) + Math.log(2)) / 2);
});

test("sameness is variations per route up to one over, averaged by step", () => {
  const steps = [
    { solutions: [3, 3, 9, 9], routes: [1, 1, 1, 1] },
    { solutions: [1, 0, 9, 9], routes: [1, 0, 1, 1] },
  ];

  const result = routeMeasures(steps).sameness;

  assertEquals(result, 1);
});

test("the fewest routes of any step, over all four lengths", () => {
  const steps = [
    { solutions: [2, 1, 0, 1], routes: [2, 1, 0, 1] },
    { solutions: [1, 0, 1, 0], routes: [1, 0, 1, 0] },
  ];

  const result = routeMeasures(steps).minRoutes;

  assertEquals(result, 2);
});

test("longer variations leave out steps with no route two or three over", () => {
  const steps = [
    { solutions: [1, 0, 4, 4], routes: [1, 0, 1, 1] },
    { solutions: [1, 0, 0, 0], routes: [1, 0, 0, 0] },
  ];

  const result = routeMeasures(steps).longerVariations;

  assertEquals(result, 3);
});
