/**
 * Rule 13's arithmetic (docs/cloudflare-move/rules.md): scope = 2^(1 + width + depth),
 * depth = max(behaviour, ui, server), each step an integer 0-2. The higher of the
 * scorer's score and the PR's stated score counts; budget is 8 by default.
 *
 * Usage: echo '<scorer JSON>' | bun score.ts [--pr-score N] [--budget N]
 * Exit:  0 within budget, 1 over budget, 2 invalid input.
 */

export const DEFAULT_BUDGET = 8;

export type Steps = {
  width: number;
  behaviour: number;
  ui: number;
  server: number;
};

export type ScorerOutput = Steps & {
  widthFactors: string[];
  depthFactors: string[];
};

const STEPS = ["width", "behaviour", "ui", "server"] as const;

export function parseScorerOutput(text: string): ScorerOutput {
  // The agent may wrap the JSON in a fence or a sentence; take the outermost braces
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) {
    throw new Error("No JSON object in scorer output");
  }
  const data = JSON.parse(text.slice(start, end + 1));
  for (const key of STEPS) {
    if (![0, 1, 2].includes(data[key])) {
      throw new Error(
        `${key} must be an integer 0-2, got ${JSON.stringify(data[key])}`,
      );
    }
  }
  for (const key of ["widthFactors", "depthFactors"] as const) {
    if (
      !Array.isArray(data[key]) ||
      !data[key].every((f: unknown) => typeof f === "string")
    ) {
      throw new Error(`${key} must be an array of strings`);
    }
  }
  return data;
}

export const depthOf = ({ behaviour, ui, server }: Steps) =>
  Math.max(behaviour, ui, server);

export const scopeOf = (steps: Steps) =>
  2 ** (1 + steps.width + depthOf(steps));

export function score(
  scorer: ScorerOutput,
  prScore?: number,
  budget = DEFAULT_BUDGET,
) {
  const scorerScore = scopeOf(scorer);
  const counting = Math.max(scorerScore, prScore ?? 0);
  return {
    width: scorer.width,
    depth: depthOf(scorer),
    scorerScore,
    prScore: prScore ?? null,
    counting,
    budget,
    pass: counting <= budget,
  };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const flag = (name: string) => {
    const at = args.indexOf(name);
    return at < 0 ? undefined : Number(args[at + 1]);
  };
  try {
    const prScore = flag("--pr-score");
    const budget = flag("--budget");
    for (const value of [prScore, budget]) {
      if (value !== undefined && !Number.isFinite(value)) {
        throw new Error("--pr-score and --budget take a number");
      }
    }
    const scorer = parseScorerOutput(await Bun.stdin.text());
    const result = score(scorer, prScore, budget);
    console.log(JSON.stringify(result));
    console.log(
      `scorer ${result.scorerScore} (width ${result.width}, depth ${result.depth}) | ` +
        `PR ${result.prScore ?? "not stated"} | counts ${result.counting} | ` +
        `budget ${result.budget}: ${result.pass ? "PASS" : "FAIL"}`,
    );
    process.exit(result.pass ? 0 : 1);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(2);
  }
}
