/**
 * Queues the next batch of pairs for `/candidates/compare`.
 *
 *   deno run -A scripts/study/compare-batch.ts [--size=30] [--dry]
 *
 * Reads every pick so far, refits the reference ranking, picks the most
 * informative pairs, solves their routes up front and writes
 * `candidates/comparisons/batches/<id>.json`. Prints the link to walk it.
 *
 * The pool: every shipped puzzle (`p:`), plus candidates that didn't ship
 * (`c:`). Left out: promoted candidates and corpus mirrors (their puzzle is
 * already in), onboarding puzzles, anything under 4 moves, and generated
 * boards rated 2 or less (known bad; picks on them add little).
 */
import {
  editFamily,
  type Family,
  type PoolEntry,
  selectPairs,
} from "./pairs.ts";
import { fitRanking } from "./rank.ts";
import { readCandidates } from "#/game/candidate-store.ts";
import { candidateSource } from "#/game/candidates.ts";
import {
  COMPARISONS_DIR,
  readPicks,
  writeBatch,
} from "#/game/comparison-store.ts";
import {
  type Batch,
  type BoardRef,
  type BoardRoutes,
  comparisonRoutes,
} from "#/game/comparison.ts";
import { getCorpusSlugs, getPuzzle } from "#/game/loader.ts";
import type { Board } from "#/game/types.ts";

const MAX_STATES = 4_000_000;
const MIN_MOVES = 4;

const args = new Map(
  Deno.args.map((arg) => {
    const [key, value] = arg.replace(/^--/, "").split("=");
    return [key, value ?? "true"];
  }),
);
const size = Number(args.get("size") ?? 30);
const dry = args.has("dry");

const family = (board: Board): Family =>
  board.portals.length ? "portals" : board.holes.length ? "holes" : "plain";

// --- pool and prior --------------------------------------------------------

const pool: PoolEntry[] = [];
const prior = new Map<BoardRef, number>();
const boards = new Map<BoardRef, Board>();

const candidates = await readCandidates();

// A puzzle shipped under a new name stays in its candidate's edit family.
const shippedFrom = new Map(
  candidates.flatMap(({ slug, promotedAs }) =>
    promotedAs ? [[promotedAs, editFamily(`c:${slug}`)]] : []
  ),
);
const lineage = (ref: BoardRef) =>
  shippedFrom.get(editFamily(ref)) ?? editFamily(ref);

for (const slug of await getCorpusSlugs()) {
  const puzzle = await getPuzzle(slug);
  if (!puzzle || puzzle.hidden || puzzle.onboardingLevel != null) continue;
  if (puzzle.minMoves < MIN_MOVES) continue;
  const ref: BoardRef = `p:${slug}`;
  pool.push({ ref, family: family(puzzle.board), lineage: lineage(ref) });
  boards.set(ref, puzzle.board);
  // Shipped is the trusted signal: it starts at a 4.
  prior.set(ref, 4);
}

for (const candidate of candidates) {
  const source = candidateSource(candidate);
  if (candidate.promotedAs || source === "corpus") continue;
  if ((candidate.minMoves ?? 0) < MIN_MOVES) continue;
  if (source === "generated" && (candidate.rating ?? 3) <= 2) continue;
  const ref: BoardRef = `c:${candidate.slug}`;
  pool.push({ ref, family: family(candidate.board), lineage: lineage(ref) });
  boards.set(ref, candidate.board);
  // Rated ones start at their rating; the old composite only breaks ties.
  prior.set(
    ref,
    (candidate.rating ?? 3) + 0.5 * ((candidate.scoring?.score ?? 0.5) - 0.5),
  );
}

// --- fit and select ----------------------------------------------------------

const picks = await readPicks();
const ranking = fitRanking(prior, picks);

const counts = Object.groupBy(pool, (entry) => entry.family);
console.log(
  `Pool ${pool.length} (${
    Object.entries(counts).map(([key, list]) => `${key} ${list!.length}`).join(
      ", ",
    )
  }), ${picks.length} picks so far`,
);

// A few spare, since a board too branchy to solve drops its pair.
const pairs = selectPairs(pool, ranking, picks, { size: size + 5 });

// --- routes --------------------------------------------------------------------

const routes: Record<string, BoardRoutes> = {};
const kept: Batch["pairs"] = [];
for (const pair of pairs) {
  if (kept.length >= size) break;
  try {
    for (const ref of [pair.a, pair.b]) {
      routes[ref] ??= comparisonRoutes(boards.get(ref)!, {
        maxStates: MAX_STATES,
      });
    }
    kept.push(pair);
  } catch (err) {
    console.warn(
      `Dropping ${pair.a} vs ${pair.b}: ${
        err instanceof Error ? err.message : err
      }`,
    );
  }
}

// Only the routes the kept pairs use.
const used = new Set(kept.flatMap((pair) => [pair.a, pair.b]));
for (const ref of Object.keys(routes)) {
  if (!used.has(ref as BoardRef)) delete routes[ref];
}

// --- write -----------------------------------------------------------------------

const id = await nextBatchId();
const batch: Batch = {
  id,
  createdAt: new Date().toISOString(),
  pairs: kept,
  routes,
};

if (dry) {
  for (const pair of kept) {
    const a = ranking.get(pair.a)!;
    const b = ranking.get(pair.b)!;
    console.log(
      `${pair.a.padEnd(24)} ${a.score.toFixed(2)}  vs  ${pair.b.padEnd(24)} ${
        b.score.toFixed(2)
      }`,
    );
  }
} else {
  await writeBatch(batch);
  console.log(`Wrote ${kept.length} pairs → /candidates/compare?batch=${id}`);
}

async function nextBatchId(): Promise<string> {
  let highest = 0;
  try {
    for await (const entry of Deno.readDir(`${COMPARISONS_DIR}/batches`)) {
      const match = entry.name.match(/^b(\d+)\.json$/);
      if (match) highest = Math.max(highest, Number(match[1]));
    }
  } catch {
    // No batches yet.
  }
  return `b${String(highest + 1).padStart(3, "0")}`;
}
