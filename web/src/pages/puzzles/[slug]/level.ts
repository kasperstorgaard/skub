import type { APIRoute } from "astro";

import { getTodaysPuzzleNumber } from "@/game/date.ts";
import { getPlayedLevel, lowerLevel, parseLevel } from "@/game/levels.ts";
import { levelQuery } from "@/game/url.ts";
import { getLevelLock, setLevelLock } from "@/server/cookies.ts";
import { getPuzzle } from "@/server/puzzles.ts";
import { readEnv } from "@/server/read-env.ts";

// Locks the puzzle at the lowest level picked, then lands on that board.
export const POST: APIRoute = async ({ params, request }) => {
  const slug = params.slug!;
  const puzzle = await getPuzzle(slug);

  // Unreleased puzzles 404, except in dev.
  const { appEnvironment, secure } = readEnv();
  const isDev = appEnvironment === "development";
  if (!puzzle || (!isDev && (puzzle.number ?? 0) > getTodaysPuzzleNumber())) {
    return new Response(null, { status: 404 });
  }

  const form = await request.formData();
  const picked = getPlayedLevel(
    puzzle,
    parseLevel(form.get("level")?.toString()),
  );
  const level = lowerLevel(getLevelLock(request.headers), picked);
  const headers = new Headers({
    location: `/puzzles/${slug}${levelQuery(level)}`,
  });
  setLevelLock(headers, { slug, level, secure });
  return new Response(null, { status: 303, headers });
};

export const ALL: APIRoute = () =>
  new Response(null, { status: 405, headers: { allow: "POST" } });
