// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/** Step 2 of docs/calibration-study.md, over every tagged candidate. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import {
  type Candidate,
  parseCandidate,
  type SolutionTag,
  type StoredSolution,
} from "../../src/game/candidates.ts";
import { decodeMoves } from "../../src/game/strings.ts";
import { CORPUS_ROOT } from "../lib/solve-boards.ts";
import { RESULTS } from "./along-route-run.ts";
import {
  type DependencyGraph,
  dependencyGraph,
  chainDepth,
  longestSpan,
  longestTrip,
} from "./dependency.ts";
import { line } from "./print.ts";
import { compare, type RouteKind, routeKind, signTest } from "./route-tags.ts";
import { type Rule, ruleScore, WEIGHTS } from "./rule-score.ts";

type Route = StoredSolution & { tags: SolutionTag[] };
type TaggedBoard = { slug: string; puzzle: Candidate; routes: Route[] };

type Along = { richness: number; sameness: number };
const along: Record<string, { routes: Record<string, Along> }> = JSON.parse(
  readFileSync(RESULTS, "utf8"),
).boards;
// NaN marks a route with no value; its board drops out of that measure.
const alongRoute = (board: TaggedBoard, route: Route, key: keyof Along) =>
  along[board.slug]?.routes[route.moves]?.[key] ?? Number.NaN;

// NaN again, for a stored route that no longer replays on its board.
function fromGraph(
  board: TaggedBoard,
  route: Route,
  measure: (graph: DependencyGraph) => number,
) {
  let graph;
  try {
    graph = dependencyGraph(board.puzzle.board, decodeMoves(route.moves));
  } catch {
    return Number.NaN;
  }
  return measure(graph);
}

// NaN as above; a penalty's points are negative, so higher is better for all.
function fromRules(
  board: TaggedBoard,
  route: Route,
  measure: (score: ReturnType<typeof ruleScore>) => number,
) {
  let score;
  try {
    score = ruleScore(board.puzzle.board, decodeMoves(route.moves));
  } catch {
    return Number.NaN;
  }
  return measure(score);
}

/** A new measure is one entry here. */
const MEASURES: Record<string, (route: Route, board: TaggedBoard) => number> = {
  deception: (route) => route.metrics.deception,
  coverage: (route) => route.metrics.coverage,
  score: (route) => route.score,
  richness: (route, board) => alongRoute(board, route, "richness"),
  // Sameness is expected higher on boring routes, so it goes in negated.
  "-sameness": (route, board) => -alongRoute(board, route, "sameness"),
  trip: (route, board) => fromGraph(board, route, longestTrip),
  span: (route, board) => fromGraph(board, route, longestSpan),
  depth: (route, board) => fromGraph(board, route, chainDepth),
  rules: (route, board) => fromRules(board, route, (score) => score.total),
  ...Object.fromEntries(
    Object.keys(WEIGHTS).map((rule) => [
      rule,
      (route: Route, board: TaggedBoard) =>
        fromRules(board, route, (score) => score.rules[rule as Rule].points),
    ]),
  ),
};

function loadBoards() {
  const dir = join(CORPUS_ROOT, "candidates");
  const boards: TaggedBoard[] = [];
  let orphans = 0;

  for (const name of readdirSync(dir).toSorted()) {
    if (!name.endsWith(".md")) continue;
    const puzzle = parseCandidate(readFileSync(join(dir, name), "utf8"));
    const tags = puzzle.solutionTags ?? {};
    const tagged = Object.keys(tags).filter((moves) => tags[moves].length);
    if (!tagged.length) continue;

    const routes = (puzzle.scoring?.solutions ?? []).map((solution) => ({
      moves: solution.moves,
      score: solution.score,
      metrics: solution.metrics,
      tags: tags[solution.moves] ?? [],
    }));
    const stored = new Set(routes.map((route) => route.moves));
    orphans += tagged.filter((moves) => !stored.has(moves)).length;
    boards.push({ slug: puzzle.slug, puzzle, routes });
  }

  return { boards, orphans };
}

const { boards, orphans } = loadBoards();
const routes = boards.flatMap((board) => board.routes);
const tagged = routes.filter((route) => route.tags.length);
const count = (tag: SolutionTag) =>
  tagged.filter((route) => route.tags.includes(tag)).length;

console.log(`Tagged boards: ${boards.length}`);
console.log(`Tagged routes: ${tagged.length}`);
console.log(`  interesting ${count("interesting")}, boring ${count("boring")}`);
console.log(`Tags on a route that isn't stored: ${orphans}`);
console.log(
  `Route kinds: ${Object.entries(
    Object.groupBy(routes, (route) => routeKind(route.tags)),
  )
    .map(([kind, group]) => `${kind} ${group.length}`)
    .join(", ")}`,
);

type Sides = { higher: RouteKind; lower: RouteKind; without?: SolutionTag };

/** `compare`, without the boards the measure has no value for. */
function measured(
  set: TaggedBoard[],
  measure: (typeof MEASURES)[string],
  sides: Sides,
) {
  const all = compare(set, measure, sides).boards;
  const kept = all.filter((b) => Number.isFinite(b.higher - b.lower));
  const lost = all.filter((b) => !kept.includes(b)).map((b) => b.slug);
  return { ...signTest(kept), boards: kept, lost };
}

function report(title: string, set: TaggedBoard[], sides: Sides) {
  console.log(`\n${title}`);
  line(["measure", "boards", "right", "wrong", "ties", "p", "lost"]);
  for (const [name, measure] of Object.entries(MEASURES)) {
    const result = measured(set, measure, sides);
    const { right, wrong, ties, p, lost } = result;
    const rounded = p.toPrecision(2);
    line([
      name,
      result.boards.length,
      right,
      wrong,
      ties,
      rounded,
      lost.length,
    ]);
  }
}

const main: Sides = { higher: "interesting-only", lower: "boring-only" };
report("Main: interesting-only over boring-only", boards, main);
report("Main, too-easy routes left out", boards, {
  ...main,
  without: "too-easy",
});

const overUntagged: Sides = { higher: "interesting-only", lower: "untagged" };
report("Order: interesting-only over untagged", boards, overUntagged);
report(
  "  boards with 8+ stored routes",
  boards.filter((board) => board.routes.length >= 8),
  overUntagged,
);
report(
  "  boards with under 8 stored routes",
  boards.filter((board) => board.routes.length < 8),
  overUntagged,
);
report("Order: interesting-only over mixed", boards, {
  higher: "interesting-only",
  lower: "mixed",
});
report("Order: mixed over untagged", boards, {
  higher: "mixed",
  lower: "untagged",
});
report("Order: mixed over boring-only", boards, {
  higher: "mixed",
  lower: "boring-only",
});

console.log("\nMain test by board");
for (const [name, measure] of Object.entries(MEASURES)) {
  const result = measured(boards, measure, main);
  const slugs = (keep: (diff: number) => boolean) =>
    result.boards
      .filter((board) => keep(board.higher - board.lower))
      .map((board) => board.slug)
      .join(", ");
  console.log(`${name}`);
  console.log(`  wrong: ${slugs((diff) => diff < -1e-9)}`);
  console.log(`  ties: ${slugs((diff) => Math.abs(diff) < 1e-9)}`);
}
