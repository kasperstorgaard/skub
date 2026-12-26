import { assertEquals } from "@std/assert";

import { editFamily, type PoolEntry, selectPairs } from "./pairs.ts";
import { fitRanking } from "./rank.ts";
import type { BoardRef } from "#/game/comparison.ts";

Deno.test("editFamily drops the source and the edit letter, not a number", () => {
  const refs: BoardRef[] = [
    "p:ezra",
    "c:ezra-l",
    "c:candidate-32-d",
    "p:kari-2",
  ];
  const result = refs.map(editFamily);
  assertEquals(result, ["ezra", "ezra", "candidate-32", "kari-2"]);
});

Deno.test("selectPairs never pairs two boards from one edit family", () => {
  // Eight boards, enough for anchor pairs as well as neighbour pairs.
  const pool: PoolEntry[] = [
    // Shipped under a new name, so only its lineage ties it to the rest.
    { ref: "p:silje", family: "plain", lineage: "lilli" },
    { ref: "c:lilli-b", family: "plain" },
    { ref: "c:lilli-c", family: "plain" },
    { ref: "c:lilli-d", family: "plain" },
    { ref: "c:lilli-e", family: "plain" },
    { ref: "c:lilli-f", family: "plain" },
    { ref: "c:lilli-g", family: "plain" },
    { ref: "c:lilli-h", family: "plain" },
  ];
  const ranking = fitRanking(new Map(pool.map(({ ref }) => [ref, 3])), []);
  const result = selectPairs(pool, ranking, [], { size: 4 });
  assertEquals(result, []);
});
