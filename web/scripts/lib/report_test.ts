import { assertAlmostEquals, assertEquals } from "@std/assert";
import { test } from "bun:test";

import { f, mean, quantiles, spearman, table } from "./report.ts";

test("f(): three decimals", () => {
  const result = f(1 / 3);

  assertEquals(result, "0.333");
});

test("f(): a dash for a number that isn't finite", () => {
  const result = f(Number.NaN);

  assertEquals(result, "—");
});

test("mean(): the average of the values", () => {
  const result = mean([1, 2, 6]);

  assertEquals(result, 3);
});

test("mean(): nothing to average is NaN", () => {
  const result = mean([]);

  assertEquals(result, Number.NaN);
});

test("quantiles(): min, median and max of unsorted values", () => {
  const result = quantiles([3, 1, 2]);

  assertEquals(result, "1.000 / 2.000 / 3.000");
});

test("quantiles(): a dash when there are no values", () => {
  const result = quantiles([]);

  assertEquals(result, "—");
});

test("table(): a markdown table with a header rule", () => {
  const result = table(["slug", "score"], [["ada", "0.5"]]);

  assertEquals(result, "| slug | score |\n| --- | --- |\n| ada | 0.5 |");
});

test("spearman(): 1 when both rank the same way", () => {
  const result = spearman([1, 2, 3], [10, 20, 90]);

  assertEquals(result, 1);
});

test("spearman(): -1 when the ranks are reversed", () => {
  const result = spearman([1, 2, 3], [3, 2, 1]);

  assertEquals(result, -1);
});

test("spearman(): tied values share their average rank", () => {
  const result = spearman([1, 1, 2], [1, 2, 3]);

  assertAlmostEquals(result, Math.sqrt(3) / 2);
});

test("spearman(): 0 when one side never varies", () => {
  const result = spearman([2, 2, 2], [1, 2, 3]);

  assertEquals(result, 0);
});
