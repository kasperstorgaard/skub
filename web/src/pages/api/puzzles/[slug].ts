import type { APIRoute } from "astro";

import { getPuzzleArchiveHref } from "@/game/url.ts";
import type { PuzzleFile } from "@/lib/offline.ts";
import { getPlayablePuzzle } from "@/server/puzzles.ts";

/** A released puzzle's file, which the service worker keeps for offline play. */
export const GET: APIRoute = async ({ params }) => {
  const puzzle = await getPlayablePuzzle(params.slug!);
  if (!puzzle) return new Response(null, { status: 404 });

  const { name, number, onboardingLevel, board, minMoves } = puzzle;
  const { flashStart, mediumStart, easyStart } = puzzle;
  const file: PuzzleFile = {
    name,
    number,
    onboardingLevel,
    board,
    minMoves,
    flashStart,
    mediumStart,
    easyStart,
    archiveHref: getPuzzleArchiveHref(puzzle),
  };
  return Response.json(file);
};
