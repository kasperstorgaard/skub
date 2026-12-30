// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * How the rule list in `rule-score.ts` reads on the labelled candidates.
 *
 *   bun scripts/study/rule-score-report.ts [--refs=p:carsten,c:camilla]
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { type Candidate, parseCandidate } from "../../src/game/candidates.ts";
import { decodeMoves } from "../../src/game/strings.ts";
import { f, mean, spearman } from "../lib/report.ts";
import { CORPUS_ROOT, flag } from "../lib/solve-boards.ts";
import { loadPool, type PoolBoard, solvePool } from "./pool.ts";
import { type Rule, ruleScore, WEIGHTS } from "./rule-score.ts";

const RULES = Object.keys(WEIGHTS) as Rule[];
const MIN_GROUP = 8;

const row = (name: string, cells: (string | number)[]) =>
  console.log(
    name.padEnd(17) + cells.map((c) => String(c).padStart(10)).join(""),
  );

// Null for a stored route that no longer replays on its board.
function tryScore(candidate: Candidate, moves: string) {
  try {
    return ruleScore(candidate.board, decodeMoves(moves));
  } catch {
    return null;
  }
}

function loadCandidates() {
  const dir = join(CORPUS_ROOT, "candidates");
  return readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .toSorted()
    .map((name) => parseCandidate(readFileSync(join(dir, name), "utf8")));
}

function routeReport(candidates: Candidate[]) {
  const stored = candidates
    .filter((c) => Object.values(c.solutionTags ?? {}).some((t) => t.length))
    .flatMap((c) =>
      (c.scoring?.solutions ?? []).map((s) => tryScore(c, s.moves)),
    );
  const scores = stored.filter((score) => score !== null);

  console.log(
    `Stored routes on tagged candidates: ${scores.length} scored, ` +
      `${stored.length - scores.length} don't replay`,
  );
  row("rule", ["routes", "share", "hits"]);
  for (const rule of RULES) {
    const hits = scores.map((score) => score.rules[rule].hits);
    const routes = hits.filter(Boolean).length;
    row(rule, [
      routes,
      `${((100 * routes) / scores.length).toFixed(1)}%`,
      hits.reduce((sum, n) => sum + n, 0),
    ]);
  }

  console.log("\nTotals");
  row("total", ["routes"]);
  const totals = Map.groupBy(scores, (score) => score.total);
  for (const [total, group] of [...totals].toSorted((a, b) => a[0] - b[0])) {
    row(String(total), [group.length]);
  }
}

function boardReport(candidates: Candidate[]) {
  const rated = candidates.flatMap((c) => {
    const first = c.scoring?.solutions[0];
    const score = first && tryScore(c, first.moves);
    if (c.rating === undefined || !score) return [];
    return [
      {
        rating: c.rating,
        minMoves: c.minMoves,
        values: {
          rules: score.total,
          ...Object.fromEntries(
            RULES.map((rule) => [rule, score.rules[rule].points]),
          ),
          minMoves: c.minMoves,
          "scoring.score": c.scoring!.score,
        } as Record<string, number>,
      },
    ];
  });
  const groups = [...Map.groupBy(rated, (b) => b.minMoves)]
    .filter(([, group]) => group.length >= MIN_GROUP)
    .toSorted((a, b) => a[0] - b[0]);
  const size = groups.reduce((sum, [, group]) => sum + group.length, 0);
  const all = candidates.filter((c) => c.rating !== undefined);
  const unsolved = all.filter((c) => !c.scoring?.solutions.length).length;

  console.log(
    `\nRating vs first stored route: ${rated.length} boards ` +
      `(rated but left out: ${unsolved} with no stored route, ` +
      `${all.length - unsolved - rated.length} that don't replay)`,
  );
  console.log(
    `Within minMoves: ${size} boards, ${groups
      .map(([moves, group]) => `${moves}: ${group.length}`)
      .join(", ")}`,
  );
  // `spearman` reads a flat column as 0; "flat" counts the groups that are.
  row("measure", ["overall", "within", "flat"]);
  for (const key of Object.keys(rated[0].values)) {
    const rho = (set: typeof rated) =>
      spearman(
        set.map((b) => b.rating),
        set.map((b) => b.values[key]),
      );
    const within = groups.reduce(
      (sum, [, group]) => sum + rho(group) * group.length,
      0,
    );
    const flat = groups.filter(
      ([, group]) => new Set(group.map((b) => b.values[key])).size === 1,
    );
    row(key, [f(rho(rated)), f(within / size), flat.length]);
  }
  console.log(`Mean rating: ${f(mean(rated.map((b) => b.rating)))}`);
}

async function refReport(refs: string[]) {
  const pool = loadPool();
  const boards = refs.map((ref) => {
    const board = pool.find((b) => b.ref === ref);
    if (!board) throw new Error(`Not in the study pool: ${ref}`);
    return board;
  });
  const solved = await solvePool(boards);

  console.log("\nFirst optimal solution per ref");
  for (const { ref, puzzle } of boards) {
    const entry = solved.get(ref as PoolBoard["ref"]);
    if (!entry) throw new Error(`No solve for ${ref}`);
    const { rules, total } = ruleScore(
      puzzle.board,
      decodeMoves(entry.optimal[0]),
    );
    const fired = RULES.filter((rule) => rules[rule].hits).map((rule) => {
      const { hits, points } = rules[rule];
      const times = hits > 1 ? ` x${hits}` : "";
      return `${rule}${times} ${points > 0 ? "+" : ""}${points}`;
    });
    console.log(
      `${ref.padEnd(16)} ${entry.minMoves} moves  total ${total}  ` +
        `${fired.join(", ") || "nothing fired"}`,
    );
    console.log(`  ${entry.optimal[0]}`);
  }
}

const refs = flag("--refs=");
const candidates = loadCandidates();
routeReport(candidates);
boardReport(candidates);
if (refs) await refReport(refs.split(","));
