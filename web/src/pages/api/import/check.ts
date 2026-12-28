import type { APIRoute } from "astro";

import type { DirectoryImport } from "@/db/auth-store.ts";
import {
  auth,
  feedback as gameFeedback,
  highscore,
  player,
  puzzle,
} from "@/db/store.ts";
import type {
  FeedbackBody,
  PlayersBody,
  SolvesBody,
} from "@/pages/api/import.ts";
import { listRatings, type ImportedScore } from "@/server/deno-backup.ts";
import { isImportAuthorized } from "@/server/import-auth.ts";
import { readEnv } from "@/server/read-env.ts";

type CheckBody =
  | SolvesBody
  | PlayersBody
  | DirectoryImport
  | FeedbackBody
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
  if ("feedback" in body) return Response.json(await checkFeedback(body));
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
    profiles: checks
      .filter((check) => check.isProfileWrong)
      .map(({ id }) => id),
  };
}

async function checkFeedback({ feedback }: FeedbackBody) {
  const byPuzzle = Map.groupBy(
    feedback.filter((item) => item.slug),
    (item) => item.slug!,
  );
  const game = feedback.filter((item) => !item.slug);
  const missing = await Promise.all([
    ...Array.from(byPuzzle, ([slug, items]) =>
      puzzle(slug).checkFeedback(items),
    ),
    ...(game.length ? [gameFeedback().checkFeedback(game)] : []),
  ]);
  const unrated = await Promise.all(
    listRatings(feedback).map(async ({ playerId, slug }) => {
      const { rated } = await player(playerId).readProgress();
      return rated.includes(slug) ? [] : [playerId];
    }),
  );
  return { missing: missing.flat(), unrated: unrated.flat() };
}
