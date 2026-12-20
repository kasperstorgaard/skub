import type { APIRoute } from "astro";

import { parseHint } from "@/game/actions/hint.ts";
import { getHintLanding } from "@/game/actions/server-hint.ts";
import { getTodaysPuzzleNumber } from "@/game/date.ts";
import { setHintCookie } from "@/server/cookies.ts";
import { getPuzzle } from "@/server/puzzles.ts";
import { readEnv } from "@/server/read-env.ts";

// Setting the flag again changes nothing, and the solve depends only on the request: a replay gets the same 303.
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
  // A hint the browser found is spent; without one the server solves, and spends only if it finds one
  const { href, spent } = getHintLanding(action, puzzle);
  const headers = new Headers({ location: href });
  if (spent) setHintCookie(headers, { slug, secure });
  return new Response(null, { status: 303, headers });
};

export const ALL: APIRoute = () =>
  new Response(null, { status: 405, headers: { allow: "POST" } });
