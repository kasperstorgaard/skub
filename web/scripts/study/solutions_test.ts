// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { walkSolutions } from "./solutions.ts";

test("walkSolutions() flags a walk cut off at the cap", () => {
  const result = walkSolutions(
    {
      root: 0,
      goals: [1, 2],
      predecessors: new Map([
        [
          1,
          [
            {
              from: 0,
              move: [
                { x: 0, y: 0 },
                { x: 7, y: 0 },
              ],
            },
          ],
        ],
        [
          2,
          [
            {
              from: 0,
              move: [
                { x: 0, y: 0 },
                { x: 0, y: 7 },
              ],
            },
          ],
        ],
      ]),
    },
    1,
  );

  assertEquals(result.capped, true);
});
