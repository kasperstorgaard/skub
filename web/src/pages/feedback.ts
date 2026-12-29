import type { APIRoute } from "astro";

import {
  feedback as feedbackStore,
  puzzle as puzzleStore,
} from "@/db/store.ts";
import {
  type FeedbackAction,
  getFeedbackHref,
  getSender,
  parseFeedback,
} from "@/game/actions/feedback.ts";
import { withRated } from "@/game/progress.ts";
import { track } from "@/server/analytics.ts";
import { writeProgressCookie } from "@/server/cookies.ts";
import { getPuzzle, getPuzzleManifest } from "@/server/puzzles.ts";
import { readEnv } from "@/server/read-env.ts";
import { getFeedbackSentProperties } from "@/server/sent-events.ts";

/** Into the puzzle's DO, or the FeedbackDO when it is about the game. */
async function store(
  action: FeedbackAction,
  from: { playerId: string; name?: string; replyTo?: string },
) {
  const { playerId, name, replyTo } = from;
  const { slug, id, rating, message, source, returnHref } = action;
  const at = Date.now();
  if (slug) {
    return puzzleStore(slug).sendFeedback({
      id,
      playerId,
      name,
      ...rating,
      message: message || undefined,
      replyTo,
      source,
      at,
    });
  }
  return feedbackStore().sendGameFeedback({
    id,
    playerId,
    name,
    message,
    replyTo,
    source,
    page: returnHref,
    at,
  });
}

// A redelivered post carries the same id and changes nothing; the answer is a 303 back, sent or failed.
export const POST: APIRoute = async ({ locals, request, url }) => {
  const { id: playerId, profile, progress } = locals.player;
  const action = parseFeedback(await request.formData(), url);
  const respond = (step: "sent" | "failed", headers = new Headers()) => {
    headers.set("location", getFeedbackHref(action.returnHref, step));
    return new Response(null, { status: 303, headers });
  };

  const { slug, rating, message } = action;
  const puzzle = slug ? await getPuzzle(slug) : null;
  // About the game: a message, no puzzle, no rating.
  const isGame = !slug;
  if (isGame ? !message : !puzzle || (!rating && !message))
    return respond("failed");

  const { name, replyTo } = getSender(profile, action);
  let isNew: boolean;
  try {
    ({ isNew } = await store(action, { playerId, name, replyTo }));
  } catch (error) {
    console.error("Saving feedback failed", error);
    return respond("failed");
  }

  if (isNew)
    track(
      request,
      "feedback_sent",
      getFeedbackSentProperties(action, puzzle, replyTo),
    );

  const headers = new Headers();
  if (puzzle && rating) {
    const next = { ...progress, rated: withRated(progress.rated, puzzle.slug) };
    const { cookieSigningKey: secret, secure } = readEnv();
    await writeProgressCookie(headers, next, {
      userId: playerId,
      secret,
      manifest: await getPuzzleManifest(),
      secure,
    });
  }
  return respond("sent", headers);
};

export const ALL: APIRoute = () =>
  new Response(null, { status: 405, headers: { allow: "POST" } });
