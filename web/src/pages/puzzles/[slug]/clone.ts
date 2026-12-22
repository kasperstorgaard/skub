import type { APIRoute } from "astro";

import { player as playerStore } from "@/db/store.ts";
import { getTodaysPuzzleNumber } from "@/game/date.ts";
import { remixDraft } from "@/game/draft.ts";
import { formatPuzzle } from "@/game/formatter.ts";
import { getPuzzle } from "@/server/puzzles.ts";
import { readEnv } from "@/server/read-env.ts";

/** Copies the puzzle's board into the player's draft and opens the editor. */
export const POST: APIRoute = async ({ params, locals, redirect }) => {
  const puzzle = await getPuzzle(params.slug!);

  // Unreleased puzzles 404, except in dev.
  const isDev = readEnv().appEnvironment === "development";
  if (!puzzle || (!isDev && (puzzle.number ?? 0) > getTodaysPuzzleNumber())) {
    return new Response(null, { status: 404 });
  }

  const draft = formatPuzzle(remixDraft(puzzle, Date.now()));
  await playerStore(locals.player.id).patchProfile({ draft });
  return redirect("/puzzles/build", 303);
};

export const ALL: APIRoute = () =>
  new Response(null, { status: 405, headers: { allow: "POST" } });
