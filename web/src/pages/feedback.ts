import type { APIRoute } from "astro";

import { puzzle as puzzleStore } from "@/db/store.ts";
import {
  getFeedbackHref,
  getSender,
  parseFeedback,
} from "@/game/actions/feedback.ts";
import { withRated } from "@/game/progress.ts";
import {
  clearProgressCookie,
  setProgressCookie,
  signProgress,
} from "@/server/cookies.ts";
import { getPuzzle, getPuzzleManifest } from "@/server/puzzles.ts";
import { readEnv } from "@/server/read-env.ts";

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
  if (!puzzle || (!rating && !message)) return respond("failed");

  const { name, replyTo } = getSender(profile, action);
  try {
    await puzzleStore(puzzle.slug).sendFeedback({
      id: action.id,
      playerId,
      name,
      ...rating,
      message: message || undefined,
      replyTo,
      source: action.source,
      at: Date.now(),
    });
  } catch (error) {
    console.error("Saving feedback failed", error);
    return respond("failed");
  }

  const headers = new Headers();
  if (rating) {
    const next = { ...progress, rated: withRated(progress.rated, puzzle.slug) };
    const { cookieSigningKey: secret, secure } = readEnv();
    const signed = await signProgress(next, playerId, {
      secret,
      manifest: await getPuzzleManifest(),
    });
    if (signed) setProgressCookie(headers, signed, secure);
    else clearProgressCookie(headers);
  }
  return respond("sent", headers);
};

export const ALL: APIRoute = () =>
  new Response(null, { status: 405, headers: { allow: "POST" } });
