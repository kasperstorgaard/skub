import type { APIRoute } from "astro";

import { puzzle as puzzleStore } from "@/db/store.ts";
import type { ImportedSolve } from "@/server/deno-backup.ts";
import { isImportAuthorized } from "@/server/import-auth.ts";
import { getPuzzle } from "@/server/puzzles.ts";
import { readEnv } from "@/server/read-env.ts";

/** One puzzle's solves, oldest first. */
type ImportBody = { slug: string; solves: ImportedSolve[] };

/**
 * Takes in the old app's solves; returns `{ added, skipped }`. Never log the
 * secret or the body.
 */
export const POST: APIRoute = async ({ request }) => {
  // 404, so a wrong secret looks like no import at all.
  if (!isImportAuthorized(readEnv().importSecret, request)) {
    return new Response(null, { status: 404 });
  }

  const { slug, solves }: ImportBody = await request.json();
  const puzzle = await getPuzzle(slug);
  if (!puzzle) return new Response("No such puzzle", { status: 400 });

  const result = await puzzleStore(slug).importSolves({
    solves,
    puzzle: { minMoves: puzzle.minMoves },
  });
  return Response.json(result);
};
