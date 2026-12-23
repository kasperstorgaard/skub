import type { APIRoute } from "astro";

import { analyseBoard } from "@/authoring/analyse-board.ts";
import { readCandidate, writeCandidate } from "@/authoring/candidate-file.ts";
import { readCandidates } from "@/authoring/read-candidates.ts";
import {
  identify,
  mergeCandidate,
  staleAnalysis,
} from "@/game/candidate-review.ts";
import { parsePuzzle } from "@/game/parser.ts";
import { CALIBRATION } from "@/game/scoring.ts";
import { getPuzzle } from "@/server/puzzles.ts";
import { readEnv } from "@/server/read-env.ts";

const text = (status: number, body: string) =>
  new Response(body, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });

/** Sends the editor's draft to review: analyses the board, writes the entry, then opens its page. */
export const POST: APIRoute = async ({ request, redirect }) => {
  // Dev-only, on top of the integration injecting it in dev alone.
  if (readEnv().appEnvironment !== "development") {
    return new Response(null, { status: 404 });
  }

  const markdown = String((await request.formData()).get("markdown"));
  const draft = parsePuzzle(markdown, { validate: false });
  const slugs = (await readCandidates()).map((candidate) => candidate.slug);
  const { name, slug, source } = identify(draft, {
    corpus: draft.name ? await getPuzzle(draft.slug) : null,
    stored: draft.name ? await readCandidate(draft.slug) : null,
    slugs,
  });

  // An unfinished board may not solve: an ordinary state mid-edit, so say so rather than 500.
  try {
    const stored = await readCandidate(slug);
    const analysis = staleAnalysis(stored, draft.board, CALIBRATION.version)
      ? analyseBoard(draft.board)
      : undefined;
    // Dated now: a stored entry keeps its own date, and a new variant is newer than its origin.
    const puzzle = { ...draft, name, slug, createdAt: new Date() };
    await writeCandidate(mergeCandidate(puzzle, stored, { source, analysis }));
  } catch (error) {
    const reason = error instanceof Error ? error.message : "solve failed";
    return text(400, `Could not analyse this board: ${reason}`);
  }

  return redirect(`/candidates/${slug}`, 303);
};

export const ALL: APIRoute = () =>
  new Response(null, { status: 405, headers: { allow: "POST" } });
