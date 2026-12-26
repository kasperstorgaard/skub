import { assertEquals } from "@std/assert";

import { fitRanking } from "./rank.ts";
import type { BoardRef, Pick } from "#/game/comparison.ts";

const pick = (a: BoardRef, b: BoardRef, margin: Pick["margin"]): Pick => ({
  a,
  b,
  margin,
  at: "2026-12-13T00:00:00.000Z",
});

const prior = new Map<BoardRef, number>([
  ["p:a", 3],
  ["p:b", 3],
  ["p:c", 3],
]);

Deno.test("fitRanking leaves unpicked boards at their prior", () => {
  const ranked = fitRanking(prior, []);
  assertEquals(ranked.get("p:a")!.score, 3);
  assertEquals(ranked.get("p:a")!.picks, 0);
});

Deno.test("fitRanking moves the preferred board up by the margin", () => {
  const ranked = fitRanking(prior, [pick("p:a", "p:b", 2)]);
  const a = ranked.get("p:a")!.score;
  const b = ranked.get("p:b")!.score;
  assertEquals(b > a, true);
  assertEquals(ranked.get("p:c")!.score, 3);
});

Deno.test("fitRanking orders a chain of picks", () => {
  const ranked = fitRanking(prior, [
    pick("p:a", "p:b", 1),
    pick("p:b", "p:c", 1),
  ]);
  const scores = ["p:a", "p:b", "p:c"].map((ref) =>
    ranked.get(ref as BoardRef)!.score
  );
  assertEquals(scores[0] < scores[1] && scores[1] < scores[2], true);
});

Deno.test("fitRanking ignores skips", () => {
  const ranked = fitRanking(prior, [pick("p:a", "p:b", null)]);
  assertEquals(ranked.get("p:a")!.picks, 0);
});
