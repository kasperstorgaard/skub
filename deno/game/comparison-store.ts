/**
 * Disk access for pairwise comparisons: batches queued by the study script and
 * the picks made on `/candidates/compare`. Dev-only, like the candidate store
 * it sits inside. Shapes live in `game/comparison.ts`.
 */
import { readCandidate } from "#/game/candidate-store.ts";
import { CANDIDATES_DIR } from "#/game/candidates.ts";
import {
  type Batch,
  type BoardRef,
  comparisonRoutes,
  type Pick,
} from "#/game/comparison.ts";
import { getPuzzle } from "#/game/loader.ts";
import type { Puzzle } from "#/game/types.ts";

export const COMPARISONS_DIR = `${CANDIDATES_DIR}/comparisons`;
const PICKS_PATH = `${COMPARISONS_DIR}/picks.jsonl`;
const batchPath = (id: string) => `${COMPARISONS_DIR}/batches/${id}.json`;

/** Bounded like the candidate analysis: a direct link solves in-request. */
const ROUTES_MAX_STATES = 4_000_000;

/** The board a ref names, or null when there is no such board. */
export async function readRef(ref: BoardRef): Promise<Puzzle | null> {
  const slug = ref.slice(2);
  if (ref.startsWith("p:")) return await getPuzzle(slug);

  const candidate = await readCandidate(slug);
  if (!candidate) return null;
  const { slug: _slug, name, board, createdAt, difficulty, minMoves } =
    candidate;
  return { slug, name, board, createdAt, difficulty, minMoves };
}

/** A queued batch, or null when the id names none. */
export async function readBatch(id: string): Promise<Batch | null> {
  if (!/^[a-z0-9-]+$/.test(id)) return null;
  try {
    return JSON.parse(await Deno.readTextFile(batchPath(id)));
  } catch (err) {
    if (err instanceof Deno.errors.NotFound) return null;
    throw err;
  }
}

export async function writeBatch(batch: Batch): Promise<void> {
  await Deno.mkdir(`${COMPARISONS_DIR}/batches`, { recursive: true });
  await Deno.writeTextFile(
    batchPath(batch.id),
    JSON.stringify(batch, null, 2) + "\n",
  );
}

/** Every pick so far, oldest first. A line that won't parse is skipped. */
export async function readPicks(): Promise<Pick[]> {
  let text: string;
  try {
    text = await Deno.readTextFile(PICKS_PATH);
  } catch (err) {
    if (err instanceof Deno.errors.NotFound) return [];
    throw err;
  }

  return text.split("\n").flatMap((line) => {
    if (!line.trim()) return [];
    try {
      return [JSON.parse(line) as Pick];
    } catch {
      console.warn(`Skipping unparsable pick: ${line}`);
      return [];
    }
  });
}

/** Appends one pick. Append-only, so a pick is never lost to a rewrite. */
export async function appendPick(pick: Pick): Promise<void> {
  await Deno.mkdir(COMPARISONS_DIR, { recursive: true });
  await Deno.writeTextFile(PICKS_PATH, JSON.stringify(pick) + "\n", {
    append: true,
  });
}

/** A side's routes: the batch's precomputed ones, else solved now. */
export function routesFor(puzzle: Puzzle, ref: BoardRef, batch: Batch | null) {
  return batch?.routes[ref] ??
    comparisonRoutes(puzzle.board, { maxStates: ROUTES_MAX_STATES });
}
