// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { compare, routeKind, signTest } from "./route-tags.ts";

test("routeKind() calls a route without tags untagged", () => {
  const result = routeKind([]);

  assertEquals(result, "untagged");
});

test("routeKind() calls an interesting route interesting-only", () => {
  const result = routeKind(["interesting", "unique"]);

  assertEquals(result, "interesting-only");
});

test("routeKind() calls a boring route boring-only", () => {
  const result = routeKind(["boring", "too-easy"]);

  assertEquals(result, "boring-only");
});

test("routeKind() calls a route tagged both mixed", () => {
  const result = routeKind(["interesting", "boring"]);

  assertEquals(result, "mixed");
});

test("routeKind() calls a route with neither other", () => {
  const result = routeKind(["unique"]);

  assertEquals(result, "other");
});

test("signTest() counts right, wrong and tied boards", () => {
  const result = signTest([
    { higher: 2, lower: 1 },
    { higher: 1, lower: 2 },
    { higher: 1, lower: 1 },
  ]);

  assertEquals(result, { right: 1, wrong: 1, ties: 1, p: 0.875 });
});

test("signTest() counts a tie as a miss in p", () => {
  const result = signTest([
    { higher: 2, lower: 1 },
    { higher: 1, lower: 1 },
  ]);

  assertEquals(result.p, 0.75);
});

test("signTest() ties values that differ only by float error", () => {
  const result = signTest([{ higher: 0.1 + 0.2, lower: 0.3 }]);

  assertEquals(result.ties, 1);
});

test("compare() takes the mean of each side per board", () => {
  const boards = [
    {
      slug: "a",
      routes: [
        { tags: ["interesting" as const], value: 2 },
        { tags: ["interesting" as const], value: 4 },
        { tags: ["boring" as const], value: 1 },
      ],
    },
  ];

  const result = compare(boards, (route) => route.value, {
    higher: "interesting-only",
    lower: "boring-only",
  });

  assertEquals(result.boards, [{ slug: "a", higher: 3, lower: 1 }]);
});

test("compare() skips a board missing one side", () => {
  const boards = [{ slug: "a", routes: [{ tags: ["interesting" as const] }] }];

  const result = compare(boards, () => 1, {
    higher: "interesting-only",
    lower: "boring-only",
  });

  assertEquals(result.boards, []);
});

test("compare() drops routes with the excluded tag before forming sides", () => {
  const boards = [
    {
      slug: "a",
      routes: [
        { tags: ["interesting" as const] },
        { tags: ["boring" as const, "too-easy" as const] },
      ],
    },
  ];

  const result = compare(boards, () => 1, {
    higher: "interesting-only",
    lower: "boring-only",
    without: "too-easy",
  });

  assertEquals(result.boards, []);
});
