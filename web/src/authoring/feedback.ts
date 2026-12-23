import type { APIRoute } from "astro";

import { readCandidate, writeCandidate } from "@/authoring/candidate-file.ts";
import { applyFeedback } from "@/game/candidate-review.ts";
import { readEnv } from "@/server/read-env.ts";

/** Saves the rating, reasons and note from the review form, then returns to the page. */
export const POST: APIRoute = async ({ params, request, redirect }) => {
  // Dev-only, on top of the integration injecting it in dev alone.
  if (readEnv().appEnvironment !== "development") {
    return new Response(null, { status: 404 });
  }

  const candidate = await readCandidate(params.slug!);
  if (!candidate) return new Response(null, { status: 404 });

  const form = await request.formData();
  const feedback = applyFeedback(candidate, {
    rating: form.get("rating") as string | null,
    toggle: form.get("toggle") as string | null,
    note: form.get("note") as string | null,
  });
  await writeCandidate({ ...candidate, ...feedback });

  return redirect(
    `/candidates/${candidate.slug}${new URL(request.url).search}`,
    303,
  );
};
