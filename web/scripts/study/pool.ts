// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * The comparison pool, mirroring `deno/scripts/study/compare-batch.ts`, and its
 * solves (cached per board layout under `scoring/study/solves/`).
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { encodeBoard } from "../../src/game/board.ts";
import { candidateSource, parseCandidate } from "../../src/game/candidates.ts";
import { parsePuzzle } from "../../src/game/parser.ts";
import type { Board, Puzzle } from "../../src/game/types.ts";
import { CORPUS_ROOT, SCORING_DIR } from "../lib/solve-boards.ts";
import type { Solved } from "./solve-worker.ts";

export const STUDY_DIR = join(SCORING_DIR, "study");
const CACHE_DIR = join(STUDY_DIR, "solves");
const WORKER = join(import.meta.dir, "solve-worker.ts");
/** Bump when the worker's output changes. */
const CACHE_VERSION = 1;
const MIN_MOVES = 4;
// Above this the solver's state key passes 2^53 and distinct states collide.
const MAX_PIECES = 8;

export type Family = "plain" | "holes" | "portals";

export type PoolBoard = {
  ref: `p:${string}` | `c:${string}`;
  family: Family;
  path: string;
  puzzle: Puzzle;
};

const family = (board: Board): Family =>
  board.portals.length ? "portals" : board.holes.length ? "holes" : "plain";

function markdownFiles(dir: string): string[] {
  return readdirSync(join(CORPUS_ROOT, dir))
    .filter((name) => name.endsWith(".md"))
    .toSorted()
    .map((name) => join(CORPUS_ROOT, dir, name));
}

export function loadPool(): PoolBoard[] {
  const pool: PoolBoard[] = [];

  for (const path of markdownFiles("static/puzzles")) {
    const puzzle = parsePuzzle(readFileSync(path, "utf8"));
    if (puzzle.hidden || puzzle.onboardingLevel != null) continue;
    if (puzzle.minMoves < MIN_MOVES) continue;
    const ref = `p:${puzzle.slug}` as const;
    pool.push({ ref, family: family(puzzle.board), path, puzzle });
  }

  for (const path of markdownFiles("candidates")) {
    let candidate;
    try {
      candidate = parseCandidate(readFileSync(path, "utf8"));
    } catch (error) {
      console.warn(`Skipping unparsable candidate ${path}`, error);
      continue;
    }
    const source = candidateSource(candidate);
    if (candidate.promotedAs || source === "corpus") continue;
    if ((candidate.minMoves ?? 0) < MIN_MOVES) continue;
    if (source === "generated" && (candidate.rating ?? 3) <= 2) continue;
    const ref = `c:${candidate.slug}` as const;
    pool.push({
      ref,
      family: family(candidate.board),
      path,
      puzzle: candidate,
    });
  }

  return pool;
}

const cachePath = (board: Board) => {
  const key = `${CACHE_VERSION}:${encodeBoard(board).join(",")}`;
  return join(
    CACHE_DIR,
    `${createHash("sha1").update(key).digest("hex")}.json`,
  );
};

/** Solves what isn't cached; boards that crash or time out are left out. */
export async function solvePool(
  pool: PoolBoard[],
  { concurrency = 8, timeoutMs = 600_000 } = {},
): Promise<Map<PoolBoard["ref"], Solved>> {
  mkdirSync(CACHE_DIR, { recursive: true });
  const solvable = pool.filter(
    (b) => b.puzzle.board.pieces.length <= MAX_PIECES,
  );
  const skipped = pool.filter((b) => !solvable.includes(b)).map((b) => b.ref);
  console.log(`Skipped, over ${MAX_PIECES} pieces: ${skipped.join(", ")}`);
  // One solve per layout, even when two refs share it.
  const byCache = new Map(solvable.map((b) => [cachePath(b.puzzle.board), b]));
  const queue = [...byCache.values()].filter(
    (b) => !existsSync(cachePath(b.puzzle.board)),
  );
  console.log(`${pool.length} boards, ${queue.length} to solve`);

  let done = 0;
  const total = queue.length;
  const drain = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const out = cachePath(next.puzzle.board);
      const worker = Bun.spawn([process.execPath, WORKER, next.path, out], {
        stdout: "ignore",
        stderr: "inherit",
        timeout: timeoutMs,
      });
      // oxlint-disable-next-line no-await-in-loop -- one solve per lane
      if ((await worker.exited) !== 0) console.warn(`Failed: ${next.ref}`);
      if (++done % 100 === 0) console.log(`solved ${done}/${total}`);
    }
  };
  await Promise.all(Array.from({ length: concurrency }, drain));

  const solved = new Map<PoolBoard["ref"], Solved>();
  for (const board of solvable) {
    const path = cachePath(board.puzzle.board);
    if (existsSync(path)) {
      solved.set(board.ref, JSON.parse(readFileSync(path, "utf8")));
    }
  }
  return solved;
}
