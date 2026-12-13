import { assertEquals } from "@std/assert";

import {
  type Batch,
  batchProgress,
  nextPairIndex,
  parseMargin,
  parseRef,
  type Pick,
} from "#/game/comparison.ts";

const batch: Batch = {
  id: "b001",
  createdAt: "2026-12-13T00:00:00.000Z",
  pairs: [
    { a: "p:anna", b: "c:bo" },
    { a: "p:carl", b: "p:dina" },
    { a: "c:eva", b: "p:finn" },
  ],
  routes: {},
};

const pick = (a: Pick["a"], b: Pick["b"], batchId = "b001"): Pick => ({
  a,
  b,
  margin: 0,
  batch: batchId,
  at: "2026-12-13T00:00:00.000Z",
});

Deno.test("parseRef takes prefixed slugs only", () => {
  assertEquals(parseRef("p:anna"), "p:anna");
  assertEquals(parseRef("c:candidate-7-d"), "c:candidate-7-d");
  assertEquals(parseRef("anna"), null);
  assertEquals(parseRef("x:anna"), null);
  assertEquals(parseRef("p:../anna"), null);
});

Deno.test("parseMargin takes whole numbers from -2 to 2", () => {
  assertEquals(parseMargin("-2"), -2);
  assertEquals(parseMargin("0"), 0);
  assertEquals(parseMargin("3"), null);
  assertEquals(parseMargin("1.5"), null);
  assertEquals(parseMargin(null), null);
  assertEquals(parseMargin(""), null);
});

Deno.test("nextPairIndex skips picked pairs, either way round", () => {
  const picks = [pick("c:bo", "p:anna")];
  assertEquals(nextPairIndex(batch, picks), 1);
  assertEquals(nextPairIndex(batch, picks, 2), 2);
});

Deno.test("nextPairIndex wraps to an earlier open pair", () => {
  const picks = [pick("p:carl", "p:dina"), pick("c:eva", "p:finn")];
  assertEquals(nextPairIndex(batch, picks, 1), 0);
});

Deno.test("nextPairIndex ignores picks from other batches", () => {
  assertEquals(nextPairIndex(batch, [pick("p:anna", "c:bo", "b002")]), 0);
});

Deno.test("batchProgress counts picked pairs", () => {
  assertEquals(
    batchProgress(batch, [pick("p:anna", "c:bo"), pick("p:anna", "c:bo")]),
    { done: 1, total: 3 },
  );
});
