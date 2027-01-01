import type { APIRoute } from "astro";

import { feedback as feedbackStore } from "@/db/store.ts";
import {
  getSubmitHref,
  getSubmitSender,
  parseSubmission,
  type SubmitStep,
} from "@/game/actions/submit.ts";
import { parsePuzzle } from "@/game/parser.ts";
import type { Puzzle } from "@/game/types.ts";
import { track } from "@/server/analytics.ts";
import { getPuzzleSubmittedProperties } from "@/server/sent-events.ts";

const respond = (step: SubmitStep) =>
  new Response(null, {
    status: 303,
    headers: { location: getSubmitHref("/puzzles/build", step) },
  });

// Stored, then emailed from the FeedbackDO's outbox. A redelivered post carries the same id and changes nothing.
// Lenient on purpose: the board is parsed, not solved; the editor keeps Send for a solved board.
export const POST: APIRoute = async ({ locals, request }) => {
  const { id: playerId, profile } = locals.player;
  const action = parseSubmission(await request.formData());
  if (!action) return respond("failed");
  let puzzle: Puzzle;
  try {
    puzzle = parsePuzzle(action.markdown, { validate: false });
  } catch {
    return respond("failed");
  }

  const { name, replyTo } = getSubmitSender(profile, action);
  let isNew: boolean;
  try {
    ({ isNew } = await feedbackStore().sendSubmission({
      id: action.id,
      playerId,
      name,
      replyTo,
      message: action.message,
      puzzleName: puzzle.name,
      puzzleSlug: puzzle.slug,
      minMoves: puzzle.minMoves,
      markdown: action.markdown,
      at: Date.now(),
    }));
  } catch (error) {
    console.error("Saving a submission failed", error);
    return respond("failed");
  }

  if (isNew)
    track(
      request,
      "puzzle_submitted",
      getPuzzleSubmittedProperties(puzzle, {
        replyTo,
        message: action.message,
      }),
    );
  return respond("sent");
};

export const ALL: APIRoute = () =>
  new Response(null, { status: 405, headers: { allow: "POST" } });
