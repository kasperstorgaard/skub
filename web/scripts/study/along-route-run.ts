// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * Richness, sameness and the moves that matter for every stored route on the
 * tagged boards, written to `scoring/study/along-routes.json` and
 * `moves-that-matter.json`. Positions are cached, so reruns resume.
 *
 *   bun scripts/study/along-route-run.ts [--main] [--anchors] [--workers=8]
 */
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import { encodeBoard, resolveMoves } from "../../src/game/board.ts";
import { type Candidate, parseCandidate } from "../../src/game/candidates.ts";
import { decodeMoves, encodeMove } from "../../src/game/strings.ts";
import type { Board, Move } from "../../src/game/types.ts";
import { CORPUS_ROOT, flag } from "../lib/solve-boards.ts";
import {
  firstMoveCounts,
  openingMoves,
  routeMeasures,
  type Step,
  stepCounts,
} from "./along-route.ts";
import { countSolutions } from "./canonical.ts";
import { dependencyGraph } from "./dependency.ts";
import { measureGrowth, slotsOf } from "./growth.ts";
import { distinct, moveKeys } from "./overlap.ts";
import { STUDY_DIR } from "./pool.ts";
import { routeKind } from "./route-tags.ts";
import { legalMoves } from "./stop-events.ts";

const CACHE_DIR = join(STUDY_DIR, "positions");
export const RESULTS = join(STUDY_DIR, "along-routes.json");
const MATTER_RESULTS = join(STUDY_DIR, "moves-that-matter.json");
const CACHE_VERSION = 3;
const EXTRA = 3;
const LIMITS = { nodes: 3_000_000, cap: 10_000 };
// The distance graph; a board that fills it is reported apart, as a lower bound.
const STATES = 12_000_000;
const THRESHOLD = 0.66;
const MAX_PIECES = 8;
const ANCHORS = ["torstein", "malene", "erik", "kim"];

type Position = {
  step: Step;
  /** Distinct first moves within +0 to +3. */
  matter: number[];
  /** Distinct legal moves at the position. */
  legal: number;
  /** First moves that aren't legal there; expected to be 0. */
  strays: number;
  /** Moves to the goal by the distance function. */
  distance: number;
  /** The search stopped before completing the last length. */
  lowerBound: boolean;
  /** The distance graph filled up, so pruning may have cut solutions. */
  shortGraph: boolean;
};

const load = (slug: string) =>
  parseCandidate(
    readFileSync(join(CORPUS_ROOT, "candidates", `${slug}.md`), "utf8"),
  );

function replays(board: Board, moves: Move[]) {
  try {
    const puck = resolveMoves(board, moves).pieces.find(
      (p) => p.type === "puck",
    );
    const goal = board.destination!;
    return puck?.x === goal.x && puck.y === goal.y;
  } catch {
    return false;
  }
}

const cachePath = (state: Board, remaining: number) => {
  const key = JSON.stringify([
    CACHE_VERSION,
    encodeBoard(state),
    remaining,
    LIMITS,
    STATES,
  ]);
  const hash = createHash("sha1").update(key).digest("hex");
  return join(CACHE_DIR, `${hash}.json`);
};

const readPosition = (path: string): Position =>
  JSON.parse(readFileSync(path, "utf8"));

// A move is its from and to cells.
const moveKey = ([from, to]: Move) => encodeMove([from, to]);

/** The routes that replay, and the positions each one passes through. */
function positionsOf(puzzle: Candidate) {
  const routes = (puzzle.scoring?.solutions ?? []).map(({ moves }) => ({
    name: moves,
    moves: decodeMoves(moves),
  }));
  const good = routes.filter((route) => replays(puzzle.board, route.moves));

  return {
    broken: routes.filter((r) => !good.includes(r)).map((r) => r.name),
    routes: good.map(({ name, moves }) => ({
      name,
      moves,
      steps: stepsOf(puzzle.board, moves),
    })),
  };
}

function solvePosition(
  state: Board,
  remaining: number,
  growth: ReturnType<typeof measureGrowth>,
): Omit<Position, "shortGraph"> {
  const distance = growth.distanceFrom(slotsOf(state, state.pieces.length));
  const budget = remaining + EXTRA;
  const direct: Move[][] = [];
  const found = countSolutions(state, budget, {
    distance: growth.distanceFrom,
    ...LIMITS,
    onSolution: (moves, _, isDirect) => {
      if (isDirect) direct.push(moves);
    },
  });
  const routes = distinct(
    direct.map((moves) => moveKeys(state, moves).landing),
    THRESHOLD,
    "cover",
  );
  const step = stepCounts(
    direct.map((moves, i) => ({ length: moves.length, route: routes[i] })),
    remaining,
  );
  const opened = direct.map((moves) => ({
    length: moves.length,
    firstMoves: openingMoves(dependencyGraph(state, moves), moves).map(moveKey),
  }));
  const legal = new Set(legalMoves(state).map(({ move }) => moveKey(move)));
  const first = new Set(opened.flatMap((s) => s.firstMoves));

  return {
    step,
    matter: firstMoveCounts(opened, remaining),
    legal: legal.size,
    strays: [...first].filter((move) => !legal.has(move)).length,
    distance,
    lowerBound: found.capped || found.levels.at(-1)?.length !== budget,
  };
}

/** Computes the positions not yet cached; `route` is one optimal solution. */
function ensurePositions(
  board: Board,
  route: Move[],
  steps: { state: Board; remaining: number; path: string }[],
) {
  const todo = new Map(
    steps.filter((s) => !existsSync(s.path)).map((s) => [s.path, s]),
  );
  if (!todo.size) return;

  const length = route.length;
  // The graph reaches twice the moves it is given, and only `length + 3` is used.
  const prefix = route.slice(0, Math.ceil((length + EXTRA) / 2));
  const growth = measureGrowth(board, prefix, STATES);
  const graphShort = growth.complete < Math.min(length + EXTRA, 2 * length);

  for (const { state, remaining, path } of todo.values()) {
    const position = {
      ...solvePosition(state, remaining, growth),
      shortGraph: graphShort,
    };
    writeFileSync(`${path}.tmp`, JSON.stringify(position));
    renameSync(`${path}.tmp`, path);
  }
}

const stepsOf = (board: Board, moves: Move[]) =>
  moves.map((_, k) => {
    const state = resolveMoves(board, moves.slice(0, k));
    const remaining = moves.length - k;
    return { k, state, remaining, path: cachePath(state, remaining) };
  });

/** Every position along an optimal solution, from the start. */
export function positionsAlong(board: Board, route: Move[]) {
  mkdirSync(CACHE_DIR, { recursive: true });
  const steps = stepsOf(board, route);
  ensurePositions(board, route, steps);
  return steps.map(({ path }) => readPosition(path));
}

function work(slug: string) {
  const puzzle = load(slug);
  const { routes } = positionsOf(puzzle);
  if (!routes.length) return;
  ensurePositions(
    puzzle.board,
    routes[0].moves,
    routes.flatMap((route) => route.steps),
  );
}

async function runBoards(slugs: string[], workers: number) {
  const queue = [...slugs];
  let done = 0;
  const drain = async () => {
    for (let slug = queue.shift(); slug; slug = queue.shift()) {
      const started = performance.now();
      const args = [process.execPath, import.meta.path, `--board=${slug}`];
      const worker = Bun.spawn(args, { stdout: "inherit", stderr: "inherit" });
      // oxlint-disable-next-line no-await-in-loop -- one board per lane
      if ((await worker.exited) !== 0) console.warn(`Failed: ${slug}`);
      const seconds = ((performance.now() - started) / 1000).toFixed(0);
      console.log(`${++done}/${slugs.length} ${slug} ${seconds}s`);
    }
  };
  await Promise.all(Array.from({ length: workers }, drain));
}

function taggedBoards(mainOnly: boolean) {
  const skipped: string[] = [];
  const slugs = readdirSync(join(CORPUS_ROOT, "candidates"))
    .filter((name) => name.endsWith(".md"))
    .toSorted()
    .map((name) => name.slice(0, -3))
    .filter((slug) => {
      const puzzle = load(slug);
      const tags = puzzle.solutionTags ?? {};
      if (!Object.values(tags).some((t) => t.length)) return false;
      if (puzzle.board.pieces.length > MAX_PIECES) {
        skipped.push(slug);
        return false;
      }
      if (!mainOnly) return true;
      const kinds = new Set(
        positionsOf(puzzle).routes.map((r) => routeKind(tags[r.name] ?? [])),
      );
      return kinds.has("interesting-only") && kinds.has("boring-only");
    });
  return { slugs, skipped };
}

function collect(slugs: string[]) {
  const boards: Record<string, { routes: Record<string, object> }> = {};
  const matter: typeof boards = {};
  let strays = 0;
  const broken: string[] = [];
  const unfinished: string[] = [];
  const mismatches: string[] = [];
  const capped = new Map<string, Set<string>>();
  const short = new Map<string, Set<string>>();
  const add = (map: typeof capped, slug: string, path: string) =>
    map.set(slug, (map.get(slug) ?? new Set()).add(path));
  const positions = new Set<string>();

  for (const slug of slugs) {
    const found = positionsOf(load(slug));
    broken.push(...found.broken.map((name) => `${slug} ${name}`));
    boards[slug] = { routes: {} };
    matter[slug] = { routes: {} };

    for (const route of found.routes) {
      if (!route.steps.every((s) => existsSync(s.path))) {
        unfinished.push(`${slug} ${route.name}`);
        continue;
      }
      const all = route.steps.map(({ k, remaining, path }) => {
        const position = readPosition(path);
        const { step, distance, lowerBound, shortGraph } = position;
        if (!positions.has(path)) strays += position.strays;
        positions.add(path);
        if (lowerBound) add(capped, slug, path);
        if (shortGraph) add(short, slug, path);
        if (distance !== remaining) {
          mismatches.push(
            `${slug} ${route.name} step ${k}: ${remaining} vs ${distance}`,
          );
        }
        const bound = lowerBound || shortGraph;
        const { matter: counts, legal } = position;
        return {
          along: { k, ...step, lowerBound: bound },
          matter: { k, counts, legal, lowerBound: bound },
        };
      });
      // Richness and sameness leave out the start, which every route shares.
      const steps = all.slice(1).map((s) => s.along);
      boards[slug].routes[route.name] = { ...routeMeasures(steps), steps };
      matter[slug].routes[route.name] = { steps: all.map((s) => s.matter) };
    }
  }

  const perBoard = (map: typeof capped) =>
    Object.fromEntries([...map].map(([slug, paths]) => [slug, paths.size]));
  return {
    positions: positions.size,
    broken,
    unfinished,
    mismatches,
    cappedSearch: perBoard(capped),
    shortGraph: perBoard(short),
    strays,
    boards,
    matter,
  };
}

async function main() {
  mkdirSync(CACHE_DIR, { recursive: true });
  const workers = Number(flag("--workers=") ?? 8);
  const started = performance.now();
  const elapsed = () => ((performance.now() - started) / 1000).toFixed(0);

  if (process.argv.includes("--anchors")) {
    await runBoards(ANCHORS, workers);
    console.log("\nAnchors, from the start: solutions / routes at +0 +1 +2 +3");
    for (const slug of ANCHORS) {
      const [route] = positionsOf(load(slug)).routes;
      const { step, lowerBound, shortGraph } = readPosition(
        route.steps[0].path,
      );
      console.log(
        `${slug.padEnd(10)} ${step.solutions.map((n, i) => `${n}/${step.routes[i]}`).join("  ")}${lowerBound ? "  (search capped)" : ""}${shortGraph ? "  (graph full)" : ""}`,
      );
    }
    console.log(`${elapsed()}s`);
    return;
  }

  const { slugs, skipped } = taggedBoards(process.argv.includes("--main"));
  await runBoards(slugs, workers);
  const { boards, matter, ...rest } = collect(slugs);
  const summary = { skippedBoards: skipped, ...rest };
  writeFileSync(RESULTS, JSON.stringify({ ...summary, boards }));
  writeFileSync(MATTER_RESULTS, JSON.stringify({ ...summary, boards: matter }));

  console.log(JSON.stringify(summary, null, 2));
  console.log(`${slugs.length} boards in ${elapsed()}s`);
}

if (import.meta.main) {
  const slug = flag("--board=");
  if (slug) work(slug);
  else await main();
}
