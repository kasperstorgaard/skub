/**
 * Solves puzzle files in `deno/`, cached by content: solving is slow (seconds,
 * occasionally minutes) but calibration-independent, so tuning costs seconds.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import type { SolvedBoard } from "./score-worker.ts";

export const CORPUS_ROOT = join(import.meta.dir, "../../../deno");
const WORKER = join(import.meta.dir, "score-worker.ts");
export const SCORING_DIR = join(import.meta.dir, "../../scoring");
const CACHE_FILE = join(SCORING_DIR, ".cache/boards.json");

export const flag = (name: string): string | undefined =>
  process.argv.find((arg) => arg.startsWith(name))?.slice(name.length);

/** Solves one file in a subprocess so a branchy board takes down only itself. */
async function solveIsolated(
  path: string,
  timeoutMs: number,
): Promise<SolvedBoard | null> {
  const worker = Bun.spawn([process.execPath, WORKER, path], {
    stdout: "pipe",
    stderr: "ignore",
    timeout: timeoutMs,
  });
  const output = await new Response(worker.stdout).text();
  return (await worker.exited) === 0 ? JSON.parse(output) : null;
}

type Cache = Record<string, { hash: string; board: SolvedBoard }>;

function readCache(): Cache {
  try {
    return JSON.parse(readFileSync(CACHE_FILE, "utf8"));
  } catch {
    return {};
  }
}

export type SolveResult = {
  /** Keyed by file stem, which is the puzzle slug. */
  boards: Map<string, SolvedBoard>;
  /** Slugs that crashed or timed out — reported, never cached. */
  skipped: string[];
};

/** Solves every `.md` in a directory under `deno/`, reusing cached results. */
export async function solveDir(
  dir: string,
  timeoutMs: number,
): Promise<SolveResult> {
  const cache = readCache();
  const names = readdirSync(join(CORPUS_ROOT, dir))
    .filter((name) => name.endsWith(".md"))
    .toSorted();

  const boards = new Map<string, SolvedBoard>();
  const skipped: string[] = [];

  for (const name of names) {
    const slug = name.replace(/\.md$/, "");
    // Keyed relative to deno/, so a cache holds across checkouts.
    const key = `${dir}/${name}`;
    const path = join(CORPUS_ROOT, key);
    const hash = createHash("sha1").update(readFileSync(path)).digest("hex");

    if (cache[key]?.hash === hash) {
      boards.set(slug, cache[key].board);
      continue;
    }

    console.log(`solving ${slug}…`);
    // oxlint-disable-next-line no-await-in-loop -- one solve at a time, for memory and honest timings
    const solved = await solveIsolated(path, timeoutMs);
    if (!solved) {
      skipped.push(slug);
      continue;
    }

    cache[key] = { hash, board: solved };
    boards.set(slug, solved);
    // Flushed per board, so an interrupted run keeps its solves.
    mkdirSync(dirname(CACHE_FILE), { recursive: true });
    writeFileSync(CACHE_FILE, JSON.stringify(cache));
  }

  return { boards, skipped };
}
