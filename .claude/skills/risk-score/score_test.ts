import { expect, test } from "bun:test";

import { parseScorerOutput, scopeOf, score } from "./score.ts";

const output = (steps: object) =>
  JSON.stringify({ widthFactors: [], depthFactors: [], ...steps });

test("scope doubles per step: trivial 2, one page at full depth 8, all over the app 32", () => {
  const scopes = [
    { width: 0, behaviour: 0, ui: 0, server: 0 },
    { width: 0, behaviour: 2, ui: 0, server: 0 },
    { width: 2, behaviour: 0, ui: 0, server: 0 },
    { width: 1, behaviour: 1, ui: 0, server: 1 },
    { width: 2, behaviour: 2, ui: 2, server: 2 },
  ].map(scopeOf);
  expect(scopes).toEqual([2, 8, 8, 8, 32]);
});

test("the higher of scorer and PR score counts, against budget 8", () => {
  const scorer = parseScorerOutput(
    `\`\`\`json\n${
      output({ width: 0, behaviour: 1, ui: 0, server: 2 })
    }\n\`\`\``,
  );
  expect(score(scorer, 4)).toEqual({
    width: 0,
    depth: 2,
    scorerScore: 8,
    prScore: 4,
    counting: 8,
    budget: 8,
    pass: true,
  });
  expect(score(scorer, 16).pass).toBe(false);
  expect(score(scorer, 16).counting).toBe(16);
});

test("steps outside 0-2 are rejected", () => {
  expect(() =>
    parseScorerOutput(output({ width: 3, behaviour: 0, ui: 0, server: 0 }))
  ).toThrow();
});
