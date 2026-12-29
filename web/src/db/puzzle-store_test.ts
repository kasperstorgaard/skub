// oxlint-disable skub/test-unit-imports -- scenario across the stores that hold a solve's stars
import { assertEquals } from "@std/assert";
import { Database } from "bun:sqlite";
import { test } from "bun:test";

import { migrateHighscore, projectSolve, readTop } from "./highscore-store.ts";
import {
  migratePlayer,
  projectSolve as projectPlayerSolve,
  readProgress,
} from "./player-store.ts";
import {
  checkSolves,
  importFeedback,
  importSolves,
  listBestSolves,
  listPathGroups,
  migratePuzzle,
  puzzleMigrations,
  readOwnFlashPaths,
  readOwnPaths,
  readSolution,
  sendFeedback,
  solve,
} from "./puzzle-store.ts";
import { buildProgress, withSolveResult } from "@/game/progress.ts";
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
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  assertEquals(result, {
    id: "s1",
    isNew: true,
    isNewPath: true,
    score: { stars: ["solve", "perfect"], pioneer: true },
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
      level: "easy" as const,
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
    level: "easy" as const,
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
      level: "easy" as const,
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
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  assertEquals(result.score, { stars: ["solve", "perfect"], pioneer: false });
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
      level: "easy" as const,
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
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  const result = db.query("SELECT id FROM solution").all();
  assertEquals(result, [{ id: "s1" }]);
});

test("a Flash solve earns one solve star and finds no path", () => {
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
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  assertEquals(result, {
    id: "s1",
    isNew: true,
    isNewPath: false,
    score: { stars: ["solve"], pioneer: false },
  });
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
      level: "easy" as const,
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
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  assertEquals(result, {
    id: "s1",
    isNew: false,
    isNewPath: false,
    score: { stars: ["solve", "perfect"], pioneer: false },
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
      level: "easy" as const,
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
      level: "easy" as const,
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
      level: "easy" as const,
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
      level: "easy" as const,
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
  const result = db
    .query("SELECT id, difficulty, created_at FROM feedback ORDER BY id")
    .all();
  assertEquals(result, [
    { id: "f1", difficulty: "hard", created_at: 1 },
    { id: "f2", difficulty: "easy", created_at: 2 },
  ]);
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
      level: "easy" as const,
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
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  const result = listBestSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { full: "easy", flash: "easy" },
  );

  assertEquals(
    result.map(({ score, moveCount }) => ({ score, moveCount })),
    [{ score: { stars: ["solve", "perfect"], pioneer: true }, moveCount: 1 }],
  );
});

test("a Flash solve is listed at its stored level", () => {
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
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  const result = listBestSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { full: "easy", flash: "easy" },
  );

  assertEquals(
    result.map((row) => row.score),
    [{ stars: ["solve"], pioneer: false }],
  );
});

test("each solve is listed at its own level", () => {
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
      level: "easy" as const,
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
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 2,
      level: "hard" as const,
      puzzle: { minMoves: 1 },
    },
  );

  const result = listBestSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { full: "easy", flash: "easy" },
  ).map((row) => `${row.playerId} ${row.level}`);

  assertEquals(result, ["p1 easy", "p2 hard"]);
});

test("a Flash solve is listed at its mapped level", () => {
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
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  const result = listBestSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { full: "hard", flash: "medium" },
  ).map((row) => row.level);

  assertEquals(result, ["medium"]);
});

test("a solve stored without a level is listed at the authored one", () => {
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
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );
  db.run("UPDATE solution SET level = NULL");

  const result = listBestSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { full: "hard", flash: "medium" },
  ).map((row) => row.level);

  assertEquals(result, ["hard"]);
});

test("a full solve outranks the same player's Flash solve at a level", () => {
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
      level: "easy" as const,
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
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  const result = listBestSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { full: "easy", flash: "easy" },
  ).map((row) => row.score);

  assertEquals(result, [{ stars: ["solve", "perfect"], pioneer: true }]);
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
      level: "easy" as const,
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
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  const result = listBestSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { full: "easy", flash: "easy" },
  ).map(({ name, claimed, score }) => ({
    name,
    claimed,
    score,
  }));

  assertEquals(result, [
    {
      name: "Ann",
      claimed: true,
      score: { stars: ["solve", "perfect"], pioneer: true },
    },
    {
      name: "Bo",
      claimed: false,
      score: { stars: ["solve", "perfect"], pioneer: false },
    },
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
          { x: 0, y: 1 },
        ],
        [
          { x: 0, y: 1 },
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
      at: 2,
      level: "easy" as const,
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
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  const result = listBestSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { full: "easy", flash: "easy" },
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
          { x: 0, y: 1 },
        ],
        [
          { x: 0, y: 1 },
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
      level: "easy" as const,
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
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  const result = listBestSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { full: "easy", flash: "easy" },
  );

  assertEquals(
    result.map((row) => row.moveCount),
    [3],
  );
});

test("paths are listed shortest first, each with its claimer first", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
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
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 1,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "b",
      playerId: "p2",
      name: "Bo",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 2,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "c",
      playerId: "p3",
      name: "Cy",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 3,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  const result = listPathGroups(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { level: "easy", minMoves: 1 },
  ).map((group) => [
    group.moves,
    group.count,
    group.solutions.map((s) => s.name),
  ]);

  assertEquals(result, [
    [1, 2, ["Bo", "Cy"]],
    [2, 1, ["Ann"]],
  ]);
});

test("a path's solutions carry the stars they earned", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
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
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 1,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "b",
      playerId: "p2",
      name: "Bo",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 2,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  const result = listPathGroups(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { level: "easy", minMoves: 1 },
  )[0].solutions.map((solution) => solution.score);

  assertEquals(result, [
    { stars: ["solve", "perfect"], pioneer: true },
    { stars: ["solve", "perfect"], pioneer: false },
  ]);
});

test("Flash solves are not on a level's paths", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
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
          { x: 0, y: 5 },
        ],
      ],
      flash: true,
      at: 1,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  const result = listPathGroups(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { level: "easy", minMoves: 1 },
  );

  assertEquals(result, []);
});

test("a player's Flash paths are counted from the Flash start", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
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
          { x: 0, y: 5 },
        ],
      ],
      flash: true,
      at: 1,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  const result = readOwnFlashPaths(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", skip: 1 },
  ).map((path) => path.moves);

  assertEquals(result, [1]);
});

test("only the first six players of a path are read, in the order they found it", () => {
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
      name: "P1",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 1,
      level: "easy" as const,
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
      name: "P2",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 2,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s3",
      playerId: "p3",
      name: "P3",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 3,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s4",
      playerId: "p4",
      name: "P4",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 4,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s5",
      playerId: "p5",
      name: "P5",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 5,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s6",
      playerId: "p6",
      name: "P6",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 6,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s7",
      playerId: "p7",
      name: "P7",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 7,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s8",
      playerId: "p8",
      name: "P8",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 8,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  const result = listPathGroups(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { level: "easy", minMoves: 1 },
  )[0];

  assertEquals(
    [result.count, result.solutions.map((solution) => solution.name)],
    [8, ["P1", "P2", "P3", "P4", "P5", "P6"]],
  );
});

test("a player's own paths carry their stars, and the latest path its players", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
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
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 1,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );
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
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 2,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "c",
      playerId: "p2",
      name: "Bo",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 3,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  const result = readOwnPaths(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", level: "easy", minMoves: 1 },
  );

  assertEquals(
    [
      result.found.map((path) => path.score),
      result.latest?.moves,
      result.latest?.count,
    ],
    [
      [
        { stars: ["solve"], pioneer: true },
        { stars: ["solve", "perfect"], pioneer: true },
      ],
      1,
      2,
    ],
  );
});

test("another player's Flash solves are not in your own", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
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
          { x: 0, y: 5 },
        ],
      ],
      flash: true,
      at: 1,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  const result = readOwnFlashPaths(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p2", skip: 1 },
  );

  assertEquals(result, []);
});

test("a player who has found nothing has no latest path", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  const result = readOwnPaths(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", level: "easy", minMoves: 1 },
  );

  assertEquals(result, { found: [], latest: null });
});

test("a solution is read by id with its moves, flash and stars", () => {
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
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  const result = readSolution(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "s1",
  );

  assertEquals(result, {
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
    level: "easy",
    score: { stars: ["solve", "perfect"], pioneer: true },
  });
});

test("a Flash solution is read with its whole solve and the Flash flag", () => {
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
          { x: 0, y: 2 },
        ],
        [
          { x: 0, y: 2 },
          { x: 0, y: 5 },
        ],
      ],
      flash: true,
      at: 1,
      level: "easy",
      puzzle: { minMoves: 2 },
    },
  );

  const result = readSolution(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "s1",
  );

  assertEquals([result?.flash, result?.moves.length], [true, 2]);
});

test("an unknown solution id reads as nothing", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  const result = readSolution(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "nope",
  );

  assertEquals(result, undefined);
});

test("a solve is scored and claimed from after its level's start", () => {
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
          { x: 0, y: 1 },
        ],
        [
          { x: 0, y: 1 },
          { x: 0, y: 2 },
        ],
        [
          { x: 0, y: 2 },
          { x: 0, y: 3 },
        ],
        [
          { x: 0, y: 3 },
          { x: 0, y: 4 },
        ],
        [
          { x: 0, y: 4 },
          { x: 0, y: 5 },
        ],
        [
          { x: 0, y: 5 },
          { x: 0, y: 6 },
        ],
        [
          { x: 0, y: 6 },
          { x: 0, y: 7 },
        ],
      ],
      flash: false,
      level: "easy",
      at: 1,
      puzzle: { minMoves: 7 },
    },
  );

  assertEquals(result.score, { stars: ["solve"], pioneer: true });
});

test("the same path is claimed once per level", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  const played = [
    [
      { x: 0, y: 1 },
      { x: 0, y: 2 },
    ],
    [
      { x: 0, y: 2 },
      { x: 0, y: 3 },
    ],
    [
      { x: 0, y: 3 },
      { x: 0, y: 4 },
    ],
    [
      { x: 0, y: 4 },
      { x: 0, y: 5 },
    ],
    [
      { x: 0, y: 5 },
      { x: 0, y: 6 },
    ],
    [
      { x: 0, y: 6 },
      { x: 0, y: 7 },
    ],
    [
      { x: 0, y: 7 },
      { x: 1, y: 7 },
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
      moves: played,
      flash: false,
      level: "medium",
      at: 1,
      puzzle: { minMoves: 7 },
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
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 1 },
        ],
        ...played,
      ],
      flash: false,
      level: "easy",
      at: 2,
      puzzle: { minMoves: 7 },
    },
  );

  assertEquals(result.isNewPath, true);
});

test("a Flash solve is stored without a level", () => {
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
      level: "medium",
      at: 1,
      puzzle: { minMoves: 7 },
    },
  );

  const result = db.query("SELECT level FROM solution").all();

  assertEquals(result, [{ level: null }]);
});

test("a solve from before levels gets the authored board's level on the next solve", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  db.run(
    `INSERT INTO solution (id, player_id, name, moves, move_count, path, solve, perfect, first, flash, rank, claimed, created_at)
     VALUES ('old', 'p0', 'Old', '', 7, 'old-path', 1, 0, 0, 0, 1, 0, 0)`,
  );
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
      level: "medium",
      at: 1,
      puzzle: { minMoves: 7 },
    },
  );

  const result = db.query("SELECT level FROM solution WHERE id = 'old'").all();

  assertEquals(result, [{ level: "medium" }]);
});

test("a level's paths leave out another level's solves", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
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
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 1,
      level: "hard" as const,
      puzzle: { minMoves: 9 },
    },
  );

  const result = listPathGroups(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { level: "medium", minMoves: 9 },
  );

  assertEquals(result, []);
});

test("a solve from before levels is on the authored level's paths", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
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
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 1,
      level: "hard" as const,
      puzzle: { minMoves: 9 },
    },
  );
  db.run("UPDATE solution SET level = NULL");

  const result = listPathGroups(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { level: "hard", minMoves: 9 },
  );

  assertEquals(result.length, 1);
});

test("an imported first takes the claim from a solve made here, which keeps its stars", () => {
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
      playerId: "tester",
      name: "Ann",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 2,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );
  importSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      puzzle: { minMoves: 1 },
      solves: [
        {
          id: "s2",
          slug: "ada",
          playerId: "p1",
          name: "Ann",
          moves: [
            [
              { x: 0, y: 0 },
              { x: 0, y: 5 },
            ],
          ],
          isFirst: true,
          at: 1,
          level: "easy" as const,
        },
      ],
    },
  );

  const result = db
    .query("SELECT id, claimed, first FROM solution ORDER BY id")
    .all();
  assertEquals(result, [
    { id: "s1", claimed: 0, first: 1 },
    { id: "s2", claimed: 1, first: 1 },
  ]);
});

test("an imported pioneer two moves over keeps it", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  importSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      puzzle: { minMoves: 1 },
      solves: [
        {
          id: "s1",
          slug: "ada",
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
          isFirst: true,
          at: 1,
          level: "easy" as const,
        },
      ],
    },
  );

  const result = db.query("SELECT first FROM solution").get();
  assertEquals(result, { first: 1 });
});

test("a repeated import leaves the claim where it went", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  importSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      puzzle: { minMoves: 1 },
      solves: [
        {
          id: "s1",
          slug: "ada",
          playerId: "p1",
          name: "Ann",
          moves: [
            [
              { x: 0, y: 0 },
              { x: 0, y: 5 },
            ],
          ],
          isFirst: false,
          at: 1,
          level: "easy" as const,
        },
      ],
    },
  );
  importSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      puzzle: { minMoves: 1 },
      solves: [
        {
          id: "s2",
          slug: "ada",
          playerId: "p2",
          name: "Ann",
          moves: [
            [
              { x: 0, y: 0 },
              { x: 0, y: 5 },
            ],
          ],
          isFirst: true,
          at: 1,
          level: "easy" as const,
        },
      ],
    },
  );
  importSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      puzzle: { minMoves: 1 },
      solves: [
        {
          id: "s1",
          slug: "ada",
          playerId: "p1",
          name: "Ann",
          moves: [
            [
              { x: 0, y: 0 },
              { x: 0, y: 5 },
            ],
          ],
          isFirst: false,
          at: 1,
          level: "easy" as const,
        },
      ],
    },
  );

  const result = db.query("SELECT id, claimed FROM solution ORDER BY id").all();
  assertEquals(result, [
    { id: "s1", claimed: 0 },
    { id: "s2", claimed: 1 },
  ]);
});

test("a player's imported path that is already stored is skipped", () => {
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
      at: 2,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  const result = importSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      puzzle: { minMoves: 1 },
      solves: [
        {
          id: "s2",
          slug: "ada",
          playerId: "p1",
          name: "Ann",
          moves: [
            [
              { x: 0, y: 0 },
              { x: 0, y: 5 },
            ],
          ],
          isFirst: true,
          at: 1,
          level: "easy" as const,
        },
      ],
    },
  );
  assertEquals(result, { added: 0, skipped: 1 });
});

test("an imported solve without a player is not passed on", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  importSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      puzzle: { minMoves: 1 },
      solves: [
        {
          id: "s1",
          slug: "ada",
          playerId: null,
          name: "Ann",
          moves: [
            [
              { x: 0, y: 0 },
              { x: 0, y: 5 },
            ],
          ],
          isFirst: false,
          at: 1,
          level: "easy" as const,
        },
      ],
    },
  );

  const result = db.query("SELECT player_id, pending FROM solution").all();
  assertEquals(result, [{ player_id: "unknown:s1", pending: 0 }]);
});

test("an imported solve without a player has found its path", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  importSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      puzzle: { minMoves: 1 },
      solves: [
        {
          id: "s1",
          slug: "ada",
          playerId: null,
          name: "Ann",
          moves: [
            [
              { x: 0, y: 0 },
              { x: 0, y: 5 },
            ],
          ],
          isFirst: false,
          at: 1,
          level: "easy" as const,
        },
      ],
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
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 2,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  ).isNewPath;
  assertEquals(result, false);
});

test("a solve after an import finds the player's imported one", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  importSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      puzzle: { minMoves: 1 },
      solves: [
        {
          id: "s1",
          slug: "ada",
          playerId: "p1",
          name: "Ann",
          moves: [
            [
              { x: 0, y: 0 },
              { x: 0, y: 5 },
            ],
          ],
          isFirst: true,
          at: 1,
          level: "easy" as const,
        },
      ],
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
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 2,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  ).id;
  assertEquals(result, "s1");
});

test("an imported first replaces the player's own later find of the path", () => {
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
      playerId: "tester",
      name: "Ann",
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      flash: false,
      at: 2,
      level: "easy" as const,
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
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );
  importSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      puzzle: { minMoves: 1 },
      solves: [
        {
          id: "s3",
          slug: "ada",
          playerId: "p1",
          name: "Ann",
          moves: [
            [
              { x: 0, y: 0 },
              { x: 0, y: 5 },
            ],
          ],
          isFirst: true,
          at: 1,
          level: "easy" as const,
        },
      ],
    },
  );

  const result = db
    .query("SELECT id, first, claimed FROM solution ORDER BY id")
    .all();
  assertEquals(result, [
    { id: "s1", first: 1, claimed: 0 },
    { id: "s3", first: 1, claimed: 1 },
  ]);
});

test("an import finds a path stored from before levels", () => {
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
      at: 2,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );
  db.run("UPDATE solution SET level = NULL");

  const result = importSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      puzzle: { minMoves: 1 },
      solves: [
        {
          id: "s2",
          slug: "ada",
          playerId: "p1",
          name: "Ann",
          moves: [
            [
              { x: 0, y: 0 },
              { x: 0, y: 5 },
            ],
          ],
          isFirst: false,
          at: 1,
          level: "easy" as const,
        },
      ],
    },
  );
  assertEquals(result, { added: 0, skipped: 1 });
});

test("a past solve of a path its player already has counts as a repeat", () => {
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
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  const result = checkSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    [
      {
        id: "s2",
        slug: "ada",
        playerId: "p1",
        name: "Ann",
        moves: [
          [
            { x: 0, y: 0 },
            { x: 0, y: 5 },
          ],
        ],
        isFirst: false,
        at: 2,
        level: "easy" as const,
      },
    ],
  );
  assertEquals(result, { missing: 0, repeats: 1 });
});

test("a past solve stored for another player counts as missing", () => {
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
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  const result = checkSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    [
      {
        id: "s1",
        slug: "ada",
        playerId: "p2",
        name: "Ann",
        moves: [
          [
            { x: 0, y: 0 },
            { x: 0, y: 5 },
          ],
        ],
        isFirst: false,
        at: 2,
        level: "easy" as const,
      },
    ],
  );
  assertEquals(result, { missing: 1, repeats: 0 });
});

test("imported feedback is never pending, so never emailed", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  importFeedback(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    [
      {
        id: "f1",
        playerId: "p1",
        liked: true,
        message: "Hi",
        source: "panel",
        at: 1,
      },
    ],
  );

  const result = db.query("SELECT pending FROM feedback").all();
  assertEquals(result, [{ pending: 0 }]);
});

test("feedback imported twice is stored once", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  importFeedback(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    [
      {
        id: "f1",
        playerId: "p1",
        liked: true,
        message: "Hi",
        source: "panel",
        at: 1,
      },
    ],
  );
  importFeedback(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    [
      {
        id: "f1",
        playerId: "p1",
        liked: true,
        message: "Hi",
        source: "panel",
        at: 1,
      },
    ],
  );

  const result = db.query("SELECT id FROM feedback").all();
  assertEquals(result, [{ id: "f1" }]);
});

test("a player's best solve takes the pioneer of another solve at the level", () => {
  const db = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  db.run(
    `INSERT INTO solution
       (id, player_id, name, moves, move_count, path, solve, perfect, first, flash, rank, claimed, created_at, level, stars, pioneer)
     VALUES
       ('s1', 'p1', 'Ann', '[]', 3, 'a', 1, 0, 1, 0, 9, 1, 1, 'hard', 1, 1),
       ('s2', 'p1', 'Ann', '[]', 2, 'b', 1, 1, 0, 0, 8, 0, 2, 'hard', 2, 0)`,
  );

  const result = listBestSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { full: "hard", flash: "hard" },
  ).map(({ score, moveCount, claimed }) => ({ score, moveCount, claimed }));

  assertEquals(result, [
    {
      score: { stars: ["solve", "perfect"], pioneer: true },
      moveCount: 2,
      claimed: false,
    },
  ]);
});

test("an easy perfect solve stored before easy-below-top keeps 2 stars; a new one stores 1; the cookie matches the rebuild", () => {
  const puzzleDb = new Database(":memory:");
  const playerDb = new Database(":memory:");
  const scoreDb = new Database(":memory:");
  migratePuzzle((sql, ...p) => ({
    toArray: () => puzzleDb.query<never, typeof p>(sql).all(...p),
  }));
  migratePlayer((sql, ...p) => ({
    toArray: () => playerDb.query<never, typeof p>(sql).all(...p),
  }));
  migrateHighscore((sql, ...p) => ({
    toArray: () => scoreDb.query<never, typeof p>(sql).all(...p),
  }));
  // Stored by the old rule, as the production rows are.
  projectPlayerSolve(
    (sql, ...p) => ({
      toArray: () => playerDb.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "old",
      slug: "old",
      moveCount: 10,
      flash: false,
      level: "easy",
      score: { stars: ["solve", "perfect"], pioneer: false },
      at: 1,
    },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => scoreDb.query<never, typeof p>(sql).all(...p),
    }),
    {
      playerId: "p1",
      slug: "old",
      level: "easy",
      score: { stars: ["solve", "perfect"], pioneer: false },
    },
  );

  // A 10-move puzzle at easy: 4 moves of the start, then 6 played.
  const stored = solve(
    (sql, ...p) => ({
      toArray: () => puzzleDb.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "new",
      playerId: "p1",
      name: "Ann",
      moves: Array.from({ length: 10 }, (_, i) => [
        { x: 0, y: i % 8 },
        { x: 1, y: i % 8 },
      ]),
      flash: false,
      at: 2,
      level: "easy",
      puzzle: { minMoves: 10 },
    },
  );
  projectPlayerSolve(
    (sql, ...p) => ({
      toArray: () => playerDb.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "new",
      slug: "new",
      moveCount: 10,
      flash: false,
      level: "easy",
      score: stored.score,
      at: 2,
    },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => scoreDb.query<never, typeof p>(sql).all(...p),
    }),
    {
      playerId: "p1",
      slug: "new",
      level: "easy",
      score: stored.score,
    },
  );

  const rebuilt = buildProgress(
    readProgress((sql, ...p) => ({
      toArray: () => playerDb.query<never, typeof p>(sql).all(...p),
    })),
    [
      { slug: "old", minMoves: 10 },
      { slug: "new", minMoves: 10 },
    ],
  );
  const live = withSolveResult(
    { progress: {}, score: {}, bests: {}, rated: [] },
    { slug: "new", level: "easy", moves: 6, score: stored.score },
  );
  const points = readTop(
    (sql, ...p) => ({
      toArray: () => scoreDb.query<never, typeof p>(sql).all(...p),
    }),
    10,
  ).map((row) => row.points);

  assertEquals(
    {
      stored: stored.score,
      oldCard: rebuilt.score.old,
      newCard: rebuilt.score.new,
      cookieMatchesRebuild: live.score.new,
      points,
    },
    {
      stored: { stars: ["solve"], pioneer: true },
      oldCard: { stars: ["solve", "perfect"], pioneer: false },
      newCard: { stars: ["solve"], pioneer: true },
      cookieMatchesRebuild: { stars: ["solve"], pioneer: true },
      points: [200],
    },
  );
});

test("with the limit unset a second player does not claim the path", () => {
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
      name: "p1",
      moves,
      flash: false,
      at: 1,
      level: "easy" as const,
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
      name: "p2",
      moves,
      flash: false,
      at: 2,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );
  assertEquals(result.isNewPath, false);
});

test("with a limit of two a second player claims the path too", () => {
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
      name: "p1",
      moves,
      flash: false,
      at: 1,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
      pathLimit: 2,
    },
  );
  const result = solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s2",
      playerId: "p2",
      name: "p2",
      moves,
      flash: false,
      at: 2,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
      pathLimit: 2,
    },
  );
  assertEquals(result.score, { stars: ["solve", "perfect"], pioneer: true });
});

test("with a limit of two a third player does not claim the path", () => {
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
      name: "p1",
      moves,
      flash: false,
      at: 1,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
      pathLimit: 2,
    },
  );
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s2",
      playerId: "p2",
      name: "p2",
      moves,
      flash: false,
      at: 2,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
      pathLimit: 2,
    },
  );
  const result = solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s3",
      playerId: "p3",
      name: "p3",
      moves,
      flash: false,
      at: 3,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
      pathLimit: 2,
    },
  );
  assertEquals(result.isNewPath, false);
});

test("a redelivered claiming solve returns its stored claim", () => {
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
      name: "p1",
      moves,
      flash: false,
      at: 1,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
      pathLimit: 2,
    },
  );
  const result = solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s1",
      playerId: "p1",
      name: "p1",
      moves,
      flash: false,
      at: 2,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
      pathLimit: 2,
    },
  );
  assertEquals(result, {
    id: "s1",
    isNew: false,
    isNewPath: true,
    score: { stars: ["solve", "perfect"], pioneer: true },
  });
});

test("a redelivered solve does not take a slot from the next player", () => {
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
      name: "p1",
      moves,
      flash: false,
      at: 1,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
      pathLimit: 2,
    },
  );
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s1",
      playerId: "p1",
      name: "p1",
      moves,
      flash: false,
      at: 2,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
      pathLimit: 2,
    },
  );
  const result = solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s2",
      playerId: "p2",
      name: "p2",
      moves,
      flash: false,
      at: 3,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
      pathLimit: 2,
    },
  );
  assertEquals(result.isNewPath, true);
});

test("a player finding a path again under a new id takes no second slot", () => {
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
      name: "p1",
      moves,
      flash: false,
      at: 1,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
      pathLimit: 2,
    },
  );
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s2",
      playerId: "p1",
      name: "p1",
      moves,
      flash: false,
      at: 2,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
      pathLimit: 2,
    },
  );
  solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s3",
      playerId: "p2",
      name: "p2",
      moves,
      flash: false,
      at: 3,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
      pathLimit: 2,
    },
  );
  const result = solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s4",
      playerId: "p3",
      name: "p3",
      moves,
      flash: false,
      at: 4,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
      pathLimit: 2,
    },
  );
  assertEquals(result.isNewPath, false);
});

test("raising the limit opens a full path to the next player", () => {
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
      name: "p1",
      moves,
      flash: false,
      at: 1,
      level: "easy" as const,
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
      name: "p2",
      moves,
      flash: false,
      at: 2,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
      pathLimit: 2,
    },
  );
  assertEquals(result.isNewPath, true);
});

test("raising the limit leaves the first claimer's pioneer", () => {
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
      name: "p1",
      moves,
      flash: false,
      at: 1,
      level: "easy" as const,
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
      name: "p2",
      moves,
      flash: false,
      at: 2,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
      pathLimit: 2,
    },
  );
  const result = readSolution(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "s1",
  );
  assertEquals(result?.score, { stars: ["solve", "perfect"], pioneer: true });
});

test("an imported first is the path's claim, so a later solve does not claim it", () => {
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
  importSolves(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      puzzle: { minMoves: 1 },
      solves: [
        {
          id: "i1",
          slug: "ada",
          playerId: "p1",
          name: "Ann",
          moves,
          level: "easy",
          isFirst: true,
          at: 1,
        },
      ],
    },
  );
  const result = solve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s2",
      playerId: "p2",
      name: "p2",
      moves,
      flash: false,
      at: 2,
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );
  assertEquals(result.isNewPath, false);
});

test("the migration keeps claimed rows and lets a path take a second claim", () => {
  const db = new Database(":memory:");
  for (const statement of puzzleMigrations.slice(0, -2).flat()) {
    db.run(statement);
  }
  db.run("CREATE TABLE schema_version (version INTEGER NOT NULL)");
  db.run("INSERT INTO schema_version (version) VALUES (?)", [
    puzzleMigrations.length - 2,
  ]);
  db.run(
    `INSERT INTO solution
       (id, player_id, name, moves, move_count, level, path, solve, perfect, first, flash, rank, claimed, created_at)
     VALUES ('old', 'p1', 'Ann', '', 1, 'easy', 'a', 1, 1, 1, 0, 3, 1, 1)`,
  );
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  const moves = [
    [
      { x: 0, y: 0 },
      { x: 0, y: 5 },
    ],
  ] satisfies [{ x: number; y: number }, { x: number; y: number }][];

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
      level: "easy" as const,
      puzzle: { minMoves: 1 },
      pathLimit: 2,
    },
  );

  assertEquals(result.isNewPath, true);
});

test("the migration counts an existing row's stars and keeps its pioneer", () => {
  const db = new Database(":memory:");
  for (const statement of puzzleMigrations.slice(0, -1).flat()) {
    db.run(statement);
  }
  db.run("CREATE TABLE schema_version (version INTEGER NOT NULL)");
  db.run("INSERT INTO schema_version (version) VALUES (?)", [
    puzzleMigrations.length - 1,
  ]);
  db.run(
    `INSERT INTO solution
       (id, player_id, name, moves, move_count, level, path, solve, perfect, first, flash, rank, claimed, created_at)
     VALUES ('old', 'p1', 'Ann', '', 1, 'easy', 'a', 1, 1, 1, 0, 3, 1, 1)`,
  );
  migratePuzzle((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  const result = db
    .query("SELECT stars, pioneer FROM solution WHERE id = 'old'")
    .get();

  assertEquals(result, { stars: 2, pioneer: 1 });
});

test("a new solve is stored with its stars and pioneer", () => {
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
      level: "easy" as const,
      puzzle: { minMoves: 1 },
    },
  );

  const result = db
    .query("SELECT stars, pioneer FROM solution WHERE id = 's1'")
    .get();

  assertEquals(result, { stars: 2, pioneer: 1 });
});
