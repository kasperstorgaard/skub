import type { APIRoute } from "astro";

import type { DirectoryImport } from "@/db/auth-store.ts";
import { auth, highscore, player, puzzle } from "@/db/store.ts";
import type { PlayersBody, SolvesBody } from "@/pages/api/import.ts";
import type { ImportedScore } from "@/server/deno-backup.ts";
import { isImportAuthorized } from "@/server/import-auth.ts";
import { readEnv } from "@/server/read-env.ts";

type CheckBody =
  | SolvesBody
  | PlayersBody
  | DirectoryImport
  | { scores: ImportedScore[] }
  | { slug: string };

/**
 * Says what of the old app's data isn't here: counts and the given player ids,
 * never stored data. Never log the secret or the body.
 */
export const POST: APIRoute = async ({ request }) => {
  if (!isImportAuthorized(readEnv().importSecret, request)) {
    return new Response(null, { status: 404 });
  }

  const body: CheckBody = await request.json();
  if ("players" in body) return Response.json(await checkPlayers(body));
  if ("logins" in body) {
    return Response.json(await auth().checkDirectory(body));
  }
  if ("scores" in body) {
    return Response.json(await highscore().compareScores(body.scores));
  }
  const store = puzzle(body.slug);
  if ("solves" in body) {
    return Response.json(await store.checkSolves(body.solves));
  }
  return Response.json(await store.countUndelivered());
};

async function checkPlayers({ players }: PlayersBody) {
  const checks = await Promise.all(
    players.map(async ({ id, sessions, ...expected }) => ({
      id,
      ...(await player(id).checkPlayer({ player: expected, sessions })),
    })),
  );
  return {
    names: checks.filter((check) => check.isNameWrong).map(({ id }) => id),
    rankingNames: await highscore().listWrongNames(
      players.flatMap(({ id, name }) => (name ? [{ id, name }] : [])),
    ),
    unregistered: checks
      .filter((check) => check.isUnregistered)
      .map(({ id }) => id),
    sessions: checks.flatMap(({ id, missingSessions }) =>
      Array.from({ length: missingSessions }, () => id),
    ),
  };
}
