import type { APIRoute } from "astro";

import { puzzle as puzzleStore } from "@/db/store.ts";
import { getLevelStart } from "@/game/level-start.ts";
import { getLevel, type Level } from "@/game/levels.ts";
import { getRegion } from "@/game/region.ts";
import type { Move } from "@/game/types.ts";
import { isE2eAuthorized } from "@/server/e2e-auth.ts";
import { getPuzzle } from "@/server/puzzles.ts";
import { readEnv } from "@/server/read-env.ts";

type SeedSolution = {
  puzzleSlug: string;
  userId: string;
  name: string;
  moves: Move[];
  /** The level `moves` are played at; its start is put in front. */
  level?: Level;
};

/**
 * Seeds a solve through `PuzzleDO.solve`, so the projections follow from the
 * outbox. Returns `{ id, score }`; 409 when the player already has that path.
 */
export const POST: APIRoute = async ({ request }) => {
  if (!isE2eAuthorized(readEnv().e2eSecret, request)) {
    return new Response("Forbidden", { status: 403 });
  }

  let body: SeedSolution;
  try {
    body = await request.json();
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }
  if (!body.puzzleSlug || !body.moves?.length || !body.name || !body.userId) {
    return new Response("Missing puzzleSlug, userId, name, or moves", {
      status: 400,
    });
  }

  const puzzle = await getPuzzle(body.puzzleSlug);
  if (!puzzle) return new Response("No such puzzle", { status: 404 });

  const result = await puzzleStore(body.puzzleSlug).solve({
    id: crypto.randomUUID(),
    playerId: body.userId,
    name: body.name,
    moves: [...getLevelStart(puzzle, body.level ?? null), ...body.moves],
    level: body.level ?? getLevel(puzzle.minMoves),
    at: Date.now(),
    puzzle,
    region: getRegion(request.cf?.timezone as string | undefined),
  });
  if (!result.isNew) return new Response("Duplicate solution", { status: 409 });

  // Respond settled: the projections have landed, so a test never races the outbox.
  await puzzleStore(body.puzzleSlug).flushOutbox();

  return Response.json({ id: result.id, score: result.score });
};
