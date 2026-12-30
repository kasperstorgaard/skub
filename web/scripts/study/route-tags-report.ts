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
import { CORPUS_ROOT } from "../lib/solve-boards.ts";
import { line } from "./print.ts";
import { compare, type RouteKind, routeKind } from "./route-tags.ts";

type Route = StoredSolution & { tags: SolutionTag[] };
type TaggedBoard = { slug: string; puzzle: Candidate; routes: Route[] };

/** A new measure is one entry here. */
const MEASURES: Record<string, (route: Route, board: TaggedBoard) => number> = {
  deception: (route) => route.metrics.deception,
  coverage: (route) => route.metrics.coverage,
  score: (route) => route.score,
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

function report(title: string, set: TaggedBoard[], sides: Sides) {
  console.log(`\n${title}`);
  line(["measure", "boards", "right", "wrong", "ties", "p"]);
  for (const [name, measure] of Object.entries(MEASURES)) {
    const result = compare(set, measure, sides);
    const { right, wrong, ties, p } = result;
    line([name, result.boards.length, right, wrong, ties, p.toPrecision(2)]);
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
  const result = compare(boards, measure, main);
  const slugs = (keep: (diff: number) => boolean) =>
    result.boards
      .filter((board) => keep(board.higher - board.lower))
      .map((board) => board.slug)
      .join(", ");
  console.log(`${name}`);
  console.log(`  wrong: ${slugs((diff) => diff < -1e-9)}`);
  console.log(`  ties: ${slugs((diff) => Math.abs(diff) < 1e-9)}`);
}
