import type { FeedbackAction } from "@/game/actions/feedback.ts";
import type { Puzzle } from "@/game/types.ts";

/** The `feedback_sent` properties; the reply address and name stay out. */
export function getFeedbackSentProperties(
  action: Pick<FeedbackAction, "rating" | "message" | "source">,
  puzzle: Pick<Puzzle, "slug" | "minMoves"> | null,
  replyTo: string | undefined,
) {
  return {
    puzzle_slug: puzzle?.slug,
    puzzle_min_moves: puzzle?.minMoves,
    feedback_source: action.source,
    rating_difficulty: action.rating?.difficulty,
    rating_liked: action.rating?.liked,
    feedback_message: action.message || undefined,
    has_reply_to: !!replyTo,
  };
}

/** The `puzzle_submitted` properties; the board, message and address stay out. */
export function getPuzzleSubmittedProperties(
  puzzle: Pick<Puzzle, "minMoves">,
  sent: { replyTo?: string; message?: string },
) {
  return {
    puzzle_min_moves: puzzle.minMoves,
    has_reply_to: !!sent.replyTo,
    has_message: !!sent.message,
  };
}
