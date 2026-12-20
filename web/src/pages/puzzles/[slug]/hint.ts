import type { APIRoute } from "astro";

import { getHintHref, parseHint } from "@/game/actions/hint.ts";
import { getServerHintHref } from "@/game/actions/server-hint.ts";
import { getTodaysPuzzleNumber } from "@/game/date.ts";
import { setHintCookie } from "@/server/cookies.ts";
import { getPuzzle } from "@/server/puzzles.ts";
import { readEnv } from "@/server/read-env.ts";

// Setting the flag again changes nothing, and the solve depends only on the board: a replay gets the same 303.
export const POST: APIRoute = async ({ params, request, url }) => {
  const slug = params.slug!;
  const puzzle = await getPuzzle(slug);

  // Unreleased puzzles 404, except in dev.
  const { appEnvironment, secure } = readEnv();
  const isDev = appEnvironment === "development";
  if (!puzzle || (!isDev && (puzzle.number ?? 0) > getTodaysPuzzleNumber())) {
    return new Response(null, { status: 404 });
  }

  const action = parseHint(slug, await request.formData(), url);
  // The browser's Worker works the hint out; without JS it's solved here
  const location = action.client
    ? getHintHref(action)
    : getServerHintHref(action, puzzle);
  const headers = new Headers({ location });
  setHintCookie(headers, { slug, secure });
  return new Response(null, { status: 303, headers });
};

export const ALL: APIRoute = () =>
  new Response(null, { status: 405, headers: { allow: "POST" } });
