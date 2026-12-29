import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { listOwnPaths, selectPaths } from "./path-list.ts";

test("the list shows the first six paths", () => {
  const groups = ["a", "b", "c", "d", "e", "f", "g"].map((canonicalKey) => ({
    canonicalKey,
    moves: 3,
    count: 1,
    solutions: [{ playerId: "p1" }],
  }));

  const result = selectPaths(groups, { id: "px", found: [], latest: null });

  assertEquals(
    result.paths.map((path) => path.canonicalKey),
    ["a", "b", "c", "d", "e", "f"],
  );
});

test("a path names its claimer and five players after", () => {
  const solutions = ["p1", "p2", "p3", "p4", "p5", "p6", "p7"].map(
    (playerId) => ({ playerId }),
  );

  const result = selectPaths(
    [{ canonicalKey: "a", moves: 3, count: 7, solutions }],
    { id: "px", found: [], latest: null },
  );

  assertEquals(
    result.paths[0].others.map((solution) => solution.playerId),
    ["p2", "p3", "p4", "p5", "p6"],
  );
});

test("a path counts the players past the ones named, read or not", () => {
  const result = selectPaths(
    [
      {
        canonicalKey: "a",
        moves: 3,
        count: 40,
        solutions: [{ playerId: "p1" }, { playerId: "p2" }],
      },
    ],
    { id: "px", found: [], latest: null },
  );

  assertEquals(result.paths[0].more, 38);
});

test("the viewer's latest path past the sixth is an extra", () => {
  const groups = ["a", "b", "c", "d", "e", "f", "g"].map((canonicalKey) => ({
    canonicalKey,
    moves: 3,
    count: 1,
    solutions: [{ playerId: "p1" }],
  }));

  const result = selectPaths(groups, {
    id: "p1",
    found: [{ canonicalKey: "g", score: { stars: ["solve"], pioneer: false } }],
    latest: groups[6],
  });

  assertEquals(result.extra?.canonicalKey, "g");
});

test("the viewer's latest path among the first six is no extra", () => {
  const group = {
    canonicalKey: "a",
    moves: 3,
    count: 1,
    solutions: [{ playerId: "p1" }],
  };

  const result = selectPaths([group], {
    id: "p1",
    found: [{ canonicalKey: "a", score: { stars: ["solve"], pioneer: false } }],
    latest: group,
  });

  assertEquals(result.extra, null);
});

test("a viewer who found a path but isn't named is 'you', out of the rest", () => {
  const group = {
    canonicalKey: "a",
    moves: 3,
    count: 8,
    solutions: ["p1", "p2", "p3", "p4", "p5", "p6"].map((playerId) => ({
      playerId,
    })),
  };

  const result = selectPaths([group], {
    id: "px",
    found: [{ canonicalKey: "a", score: { stars: ["solve"], pioneer: false } }],
    latest: group,
  });

  assertEquals(
    [result.paths[0].you, result.paths[0].more],
    [{ stars: ["solve"], pioneer: false }, 1],
  );
});

test("a viewer named on their path isn't also 'you'", () => {
  const result = selectPaths(
    [
      {
        canonicalKey: "a",
        moves: 3,
        count: 2,
        solutions: [{ playerId: "p1" }, { playerId: "p2" }],
      },
    ],
    {
      id: "p2",
      found: [
        { canonicalKey: "a", score: { stars: ["solve"], pioneer: false } },
      ],
      latest: null,
    },
  );

  assertEquals(result.paths[0].you, null);
});

test("every one of a player's own paths is listed, past the list's limit", () => {
  const groups = Array.from({ length: 7 }, (_, index) => ({
    canonicalKey: `path-${index}`,
    moves: 6,
    count: 1,
    solutions: [{ id: `s${index}` }],
  }));

  const result = listOwnPaths(groups);

  assertEquals(result.length, 7);
});
