import { assertEquals } from "@std/assert";
import { Database } from "bun:sqlite";
import { test } from "bun:test";

import { migratePuzzle, solve } from "./puzzle-store.ts";
import type { Move } from "#/game/types.ts";

test("a solve claims the path and computes its stars", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  const result = solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s1",
      playerId: "p1",
      name: "Ann",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 1,
      puzzle: { minMoves: 1 },
    },
  );

  assertEquals(result, {
    id: "s1",
    isNew: true,
    isNewPath: true,
    stars: ["solve", "perfect", "first"],
    score: ["solve", "perfect", "first"],
  });
});

test("a solve is flagged for the outbox", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s1",
      playerId: "p1",
      name: "Ann",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 1,
      puzzle: { minMoves: 1 },
    },
  );

  const result = db.query("SELECT id, pending FROM solution").all();
  assertEquals(result, [{ id: "s1", pending: 1 }]);
});

test("a redelivered solve changes nothing and returns the same result", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  const input = {
    id: "s1",
    playerId: "p1",
    name: "Ann",
    moves: [
      [
        { x: 0, y: 0 },
        { x: 0, y: 5 },
      ],
    ] satisfies Move[],
    flash: false,
    at: 1,
    puzzle: { minMoves: 1 },
  };
  const first = solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    input,
  );

  const result = solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    input,
  );

  assertEquals(result, { ...first, isNew: false });
});

test("a redelivered solve leaves the path group count alone", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  const input = {
    id: "s1",
    playerId: "p1",
    name: "Ann",
    moves: [
      [
        { x: 0, y: 0 },
        { x: 0, y: 5 },
      ],
    ] satisfies Move[],
    flash: false,
    at: 1,
    puzzle: { minMoves: 1 },
  };
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    input,
  );
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    input,
  );

  const result = db.query("SELECT count FROM path_group").all();
  assertEquals(result, [{ count: 1 }]);
});

test("a second player on the same path does not claim it", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  const moves = [
    [
      { x: 0, y: 0 },
      { x: 0, y: 5 },
    ],
  ] satisfies [{ x: number; y: number }, { x: number; y: number }][];
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s1",
      playerId: "p1",
      name: "Ann",
      moves,
      flash: false,
      at: 1,
      puzzle: { minMoves: 1 },
    },
  );

  const result = solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s2",
      playerId: "p2",
      name: "Bo",
      moves,
      flash: false,
      at: 2,
      puzzle: { minMoves: 1 },
    },
  );

  assertEquals(result.stars, ["solve", "perfect"]);
});

test("the same player finding the same path under a new id changes nothing", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  const moves = [
    [
      { x: 0, y: 0 },
      { x: 0, y: 5 },
    ],
  ] satisfies [{ x: number; y: number }, { x: number; y: number }][];
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s1",
      playerId: "p1",
      name: "Ann",
      moves,
      flash: false,
      at: 1,
      puzzle: { minMoves: 1 },
    },
  );

  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s2",
      playerId: "p1",
      name: "Ann",
      moves,
      flash: false,
      at: 2,
      puzzle: { minMoves: 1 },
    },
  );

  const result = db.query("SELECT id FROM solution").all();
  assertEquals(result, [{ id: "s1" }]);
});

test("a Flash solve earns flash and finds no path", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  const result = solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s1",
      playerId: "p1",
      name: "Ann",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      flash: true,
      at: 1,
      puzzle: { minMoves: 1 },
    },
  );

  assertEquals(result, {
    id: "s1",
    isNew: true,
    isNewPath: false,
    stars: ["flash"],
    score: ["flash"],
  });
});

test("a full solve after a Flash one gives the player the full stars", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  const moves = [
    [
      { x: 0, y: 0 },
      { x: 0, y: 5 },
    ],
  ] satisfies [{ x: number; y: number }, { x: number; y: number }][];
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s1",
      playerId: "p1",
      name: "Ann",
      moves,
      flash: true,
      at: 1,
      puzzle: { minMoves: 1 },
    },
  );

  const result = solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s2",
      playerId: "p1",
      name: "Ann",
      moves,
      flash: false,
      at: 2,
      puzzle: { minMoves: 1 },
    },
  );

  assertEquals(result.score, ["solve", "perfect", "first"]);
});

test("a longer solve after a better one keeps the better score", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s1",
      playerId: "p1",
      name: "Ann",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 1,
      puzzle: { minMoves: 1 },
    },
  );

  const result = solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s2",
      playerId: "p1",
      name: "Ann",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 3, y: 0 },
        ],
        [
          { x: 3, y: 0 },
          { x: 3, y: 5 },
        ],
      ],
      flash: false,
      at: 2,
      puzzle: { minMoves: 1 },
    },
  );

  assertEquals(result.score, ["solve", "perfect", "first"]);
});

test("the same player under a new id gets no first", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  const moves: Move[] = [
    [
      { x: 0, y: 0 },
      { x: 0, y: 5 },
    ],
  ];
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s1",
      playerId: "p1",
      name: "N",
      moves,
      flash: false,
      at: 1,
      puzzle: { minMoves: 1 },
    },
  );

  const result = solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s2",
      playerId: "p1",
      name: "N",
      moves,
      flash: false,
      at: 2,
      puzzle: { minMoves: 1 },
    },
  );

  assertEquals(result, {
    id: "s1",
    isNew: false,
    isNewPath: false,
    stars: ["solve", "perfect"],
    score: ["solve", "perfect", "first"],
  });
});

test("a second player's solve raises the path group count", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  const moves: Move[] = [
    [
      { x: 0, y: 0 },
      { x: 0, y: 5 },
    ],
  ];
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s1",
      playerId: "p1",
      name: "N",
      moves,
      flash: false,
      at: 1,
      puzzle: { minMoves: 1 },
    },
  );
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s2",
      playerId: "p2",
      name: "N",
      moves,
      flash: false,
      at: 2,
      puzzle: { minMoves: 1 },
    },
  );

  const result = db.query("SELECT count FROM path_group").all();
  assertEquals(result, [{ count: 2 }]);
});

test("a Flash solve leaves the path groups untouched", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  const moves: Move[] = [
    [
      { x: 0, y: 0 },
      { x: 0, y: 5 },
    ],
  ];
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s1",
      playerId: "p1",
      name: "N",
      moves,
      flash: true,
      at: 1,
      puzzle: { minMoves: 1 },
    },
  );

  const result = db.query("SELECT count FROM path_group").all();
  assertEquals(result, []);
});
