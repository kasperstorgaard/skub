import type { APIRoute } from "astro";
import { h } from "preact";
import { renderToString } from "preact-render-to-string";

import { Thumbnail, type ThumbnailColors } from "@/components/thumbnail.tsx";
import { resolveMoves } from "@/game/board.ts";
import { getTodaysPuzzleNumber } from "@/game/date.ts";
import { getLevelStart } from "@/game/level-start.ts";
import { getLevelParam } from "@/game/url.ts";
import { getPuzzle } from "@/server/puzzles.ts";
import { readEnv } from "@/server/read-env.ts";

// Matches the actual rendered thumbnail: light-mode piece colors on dark background.
const OG_COLORS: ThumbnailColors = {
  ui1: "#38d9a9",
  ui2: "#ffe066",
  ui3: "#7950f2",
  ui4: "#fd7e14",
  hole: "#05060a",
  portal: "#4dabf7",
  portalAlt: "#364fc7",
};

// gray-9 (surface-1 dark)
const BACKGROUND = "#212529";

export const GET: APIRoute = async ({ params, url }) => {
  const puzzle = await getPuzzle(params.slug!);

  // Unreleased puzzles 404, except in dev.
  const isDev = readEnv().appEnvironment === "development";
  if (!puzzle || (!isDev && (puzzle.number ?? 0) > getTodaysPuzzleNumber())) {
    return new Response(null, { status: 404 });
  }

  // The board as the shared URL's level starts it.
  const start = getLevelStart(puzzle, getLevelParam(url.searchParams));
  const svg = renderToString(
    h(Thumbnail, {
      board: resolveMoves(puzzle.board, start),
      width: 400,
      height: 400,
      colors: OG_COLORS,
      background: BACKGROUND,
    }),
  );

  return new Response(svg, { headers: { "content-type": "image/svg+xml" } });
};
