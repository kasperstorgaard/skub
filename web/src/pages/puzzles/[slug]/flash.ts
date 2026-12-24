import type { APIRoute } from "astro";

import { getFlashLandingHref, parseFlash } from "@/game/actions/flash.ts";
import { getTodaysPuzzleNumber } from "@/game/date.ts";
import { getOfferedFlashLevel } from "@/game/levels.ts";
import {
  clearFlashOn,
  setFlashExplained,
  setFlashOn,
} from "@/server/cookies.ts";
import { getPuzzle } from "@/server/puzzles.ts";
import { readEnv } from "@/server/read-env.ts";

// Setting or clearing the flag again changes nothing: a replay gets the same 303.
export const POST: APIRoute = async ({ params, request }) => {
  const slug = params.slug!;
  const puzzle = await getPuzzle(slug);

  // Unreleased puzzles 404, except in dev.
  const { appEnvironment, secure } = readEnv();
  const isDev = appEnvironment === "development";
  if (!puzzle || (!isDev && (puzzle.number ?? 0) > getTodaysPuzzleNumber())) {
    return new Response(null, { status: 404 });
  }

  const action = parseFlash(slug, await request.formData());
  const headers = new Headers({
    location: getFlashLandingHref({
      ...action,
      level: getOfferedFlashLevel(puzzle),
    }),
  });
  // Any answer explains Flash; "Not now" switches nothing.
  setFlashExplained(headers, secure);
  if (action.on) setFlashOn(headers, { slug, secure });
  else if (!action.notNow) clearFlashOn(headers, slug);
  return new Response(null, { status: 303, headers });
};

export const ALL: APIRoute = () =>
  new Response(null, { status: 405, headers: { allow: "POST" } });
