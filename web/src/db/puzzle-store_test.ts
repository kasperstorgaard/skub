import { assertEquals } from "@std/assert";
import { Database } from "bun:sqlite";
import { test } from "bun:test";

import {
  latestRating,
  listBestSolves,
  migratePuzzle,
  sendFeedback,
  solve,
} from "./puzzle-store.ts";
import type { Move } from "@/game/types.ts";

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

test("a second solve on a claimed path is not claimed", () => {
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
      playerId: "p2",
      name: "N",
      moves,
      flash: false,
      at: 2,
      puzzle: { minMoves: 1 },
    },
  );

  assertEquals(result.isNewPath, false);
});

test("a Flash solve does not stop a later full solve claiming the path", () => {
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

  const result = solve(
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

  assertEquals(result.isNewPath, true);
});

test("a submission is stored and flagged pending", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  sendFeedback(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { id: "f1", playerId: "p1", source: "panel", at: 1, message: "Love it" },
  );
  const result = db.query("SELECT id, message, pending FROM feedback").all();

  assertEquals(result, [{ id: "f1", message: "Love it", pending: 1 }]);
});

test("a redelivered submission with a later time changes nothing", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  sendFeedback(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { id: "f1", playerId: "p1", source: "panel", at: 1, difficulty: "hard" },
  );
  sendFeedback(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { id: "f2", playerId: "p1", source: "panel", at: 2, difficulty: "easy" },
  );
  sendFeedback(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { id: "f1", playerId: "p1", source: "panel", at: 3, difficulty: "hard" },
  );
  const result = latestRating(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "p1",
  );

  assertEquals(result, { difficulty: "easy" });
});

test("the latest rating wins on read", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  sendFeedback(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { id: "f1", playerId: "p1", source: "panel", at: 1, difficulty: "hard" },
  );
  sendFeedback(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { id: "f2", playerId: "p1", source: "panel", at: 2, difficulty: "easy" },
  );
  const result = latestRating(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "p1",
  );

  assertEquals(result, { difficulty: "easy" });
});

test("a later liked-only rating clears difficulty", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  sendFeedback(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "f1",
      playerId: "p1",
      source: "panel",
      at: 1,
      difficulty: "hard",
      liked: false,
    },
  );
  sendFeedback(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { id: "f2", playerId: "p1", source: "panel", at: 2, liked: true },
  );
  const result = latestRating(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "p1",
  );

  assertEquals(result, { liked: true });
});

test("a message-only submission is not a rating", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  sendFeedback(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { id: "f1", playerId: "p1", source: "panel", at: 1, message: "Hi" },
  );
  const result = latestRating(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "p1",
  );

  assertEquals(result, undefined);
});

test("a player with several solves is listed once, with their best", () => {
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
          { x: 0, y: 3 },
        ],
        [
          { x: 0, y: 3 },
          { x: 0, y: 5 },
        ],
      ],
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
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 2,
      puzzle: { minMoves: 1 },
    },
  );

  const result = listBestSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "any",
  );

  assertEquals(
    result.map(({ stars, moveCount }) => ({ stars, moveCount })),
    [{ stars: ["solve", "perfect", "first"], moveCount: 1 }],
  );
});

test("a Flash solve is listed under any", () => {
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
      flash: true,
      at: 1,
      puzzle: { minMoves: 1 },
    },
  );

  const result = listBestSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "any",
  );

  assertEquals(
    result.map((row) => row.stars),
    [["flash"]],
  );
});

test("a Flash solve is listed under flash", () => {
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
      flash: true,
      at: 1,
      puzzle: { minMoves: 1 },
    },
  );

  const result = listBestSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "flash",
  );

  assertEquals(
    result.map((row) => row.stars),
    [["flash"]],
  );
});

test("a full solve is not listed under flash", () => {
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

  const result = listBestSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "flash",
  );

  assertEquals(result, []);
});

test("a full solve outranks the same player's Flash solve under any", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  const moves = [
    [
      { x: 0, y: 0 },
      { x: 0, y: 5 },
    ],
  ] satisfies Move[];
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

  const result = listBestSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "any",
  ).map((row) => row.stars);

  assertEquals(result, [["solve", "perfect", "first"]]);
});

test("a player on a path another claimed is listed without first", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  const moves = [
    [
      { x: 0, y: 0 },
      { x: 0, y: 5 },
    ],
  ] satisfies Move[];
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
      playerId: "p2",
      name: "Bo",
      moves,
      flash: false,
      at: 2,
      puzzle: { minMoves: 1 },
    },
  );

  const result = listBestSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "any",
  ).map(({ name, claimed, stars }) => ({
    name,
    claimed,
    stars,
  }));

  assertEquals(result, [
    { name: "Ann", claimed: true, stars: ["solve", "perfect", "first"] },
    { name: "Bo", claimed: false, stars: ["solve", "perfect"] },
  ]);
});

test("on equal ranks, the earlier solve is the best", () => {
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
          { x: 0, y: 3 },
        ],
        [
          { x: 0, y: 3 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 2,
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
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 2 },
        ],
        [
          { x: 0, y: 2 },
          { x: 0, y: 3 },
        ],
        [
          { x: 0, y: 3 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 1,
      puzzle: { minMoves: 1 },
    },
  );

  const result = listBestSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "any",
  );

  assertEquals(
    result.map((row) => row.moveCount),
    [3],
  );
});

test("on equal ranks and times, the lower id is the best", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "b",
      playerId: "p1",
      name: "Ann",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 3 },
        ],
        [
          { x: 0, y: 3 },
          { x: 0, y: 5 },
        ],
      ],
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
      id: "a",
      playerId: "p1",
      name: "Ann",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 2 },
        ],
        [
          { x: 0, y: 2 },
          { x: 0, y: 3 },
        ],
        [
          { x: 0, y: 3 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 1,
      puzzle: { minMoves: 1 },
    },
  );

  const result = listBestSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "any",
  );

  assertEquals(
    result.map((row) => row.moveCount),
    [3],
  );
});
