import type { APIRoute } from "astro";

import type { DirectoryImport } from "@/db/auth-store.ts";
import type { PlayerImport } from "@/db/player-store.ts";
import {
  auth,
  highscore,
  player as playerStore,
  puzzle as puzzleStore,
} from "@/db/store.ts";
import type { ImportedSolve } from "@/server/deno-backup.ts";
import { isImportAuthorized } from "@/server/import-auth.ts";
import { getPuzzle } from "@/server/puzzles.ts";
import { readEnv } from "@/server/read-env.ts";

/** One puzzle's solves, oldest first. */
export type SolvesBody = { slug: string; solves: ImportedSolve[] };

/** A chunk of players: each is a call, and a request has only so many. */
export type PlayersBody = {
  players: (PlayerImport["player"] &
    Pick<PlayerImport, "sessions"> & { id: string })[];
};

type ImportBody = SolvesBody | PlayersBody | DirectoryImport;

/**
 * Takes in the old app's players, logins and solves; answers with counts only.
 * Never log the secret or the body.
 */
export const POST: APIRoute = async ({ request }) => {
  // 404, so a wrong secret looks like no import at all.
  if (!isImportAuthorized(readEnv().importSecret, request)) {
    return new Response(null, { status: 404 });
  }

  const body: ImportBody = await request.json();
  if ("players" in body) return importPlayers(body);
  if ("logins" in body) {
    await auth().importDirectory(body);
    return Response.json({});
  }
  return importSolves(body);
};

async function importPlayers({ players }: PlayersBody) {
  const at = Date.now();
  await Promise.all(
    players.map(({ id, sessions, ...player }) =>
      playerStore(id).importPlayer({ player, sessions, at }),
    ),
  );
  // Before any solve reaches the ranking, which otherwise keeps the solve's name.
  await highscore().importPlayerNames(
    players.flatMap(({ id, name }) => (name ? [{ id, name }] : [])),
  );
  return Response.json({ players: players.length });
}

async function importSolves({ slug, solves }: SolvesBody) {
  const puzzle = await getPuzzle(slug);
  if (!puzzle) return new Response("No such puzzle", { status: 400 });

  const result = await puzzleStore(slug).importSolves({
    solves,
    puzzle: { minMoves: puzzle.minMoves },
  });
  return Response.json(result);
}
