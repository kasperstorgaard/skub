import { assertEquals, assertThrows } from "@std/assert";
import { test } from "bun:test";

import { getBlastRadius } from "./blast-radius.ts";

test("getBlastRadius runs a changed page's tests and the journeys", () => {
  const selected = getBlastRadius(["src/game/board.ts"], {
    "src/pages/puzzles/[slug]/index.astro": [
      "src/pages/puzzles/[slug]/index.astro",
      "src/game/board.ts",
    ],
    "src/pages/profile/index.astro": ["src/pages/profile/index.astro"],
    "src/pages/puzzles/[slug]/_e2e/puzzle_test.ts": [
      "src/pages/puzzles/[slug]/_e2e/puzzle_test.ts",
    ],
    "src/pages/profile/_e2e/profile_test.ts": [
      "src/pages/profile/_e2e/profile_test.ts",
    ],
    "e2e/new-user-journey_test.ts": ["e2e/new-user-journey_test.ts"],
  });

  assertEquals(selected, [
    "e2e/new-user-journey_test.ts",
    "src/pages/puzzles/[slug]/_e2e/puzzle_test.ts",
  ]);
});

test("getBlastRadius runs nothing for markdown", () => {
  const selected = getBlastRadius(["notes/boxy.md"], {
    "src/pages/puzzles/[slug]/_e2e/puzzle_test.ts": [
      "src/pages/puzzles/[slug]/_e2e/puzzle_test.ts",
    ],
    "e2e/new-user-journey_test.ts": ["e2e/new-user-journey_test.ts"],
  });

  assertEquals(selected, []);
});

test("getBlastRadius runs everything when the app shell changes", () => {
  const selected = getBlastRadius(["src/layouts/Base.astro"], {
    "src/pages/profile/_e2e/profile_test.ts": [
      "src/pages/profile/_e2e/profile_test.ts",
    ],
    "e2e/new-user-journey_test.ts": ["e2e/new-user-journey_test.ts"],
  });

  assertEquals(selected, [
    "e2e/new-user-journey_test.ts",
    "src/pages/profile/_e2e/profile_test.ts",
  ]);
});

test("getBlastRadius throws for an unclassified file", () => {
  assertThrows(() =>
    getBlastRadius(["Makefile"], {
      "e2e/new-user-journey_test.ts": ["e2e/new-user-journey_test.ts"],
    }),
  );
});
