import type { APIRoute } from "astro";

import { readCandidate, writeCandidate } from "@/authoring/candidate-file.ts";
import { toggleRouteTag } from "@/game/candidate-review.ts";
import { readEnv } from "@/server/read-env.ts";

/** Toggles one tag on one route, then returns to the page. */
export const POST: APIRoute = async ({ params, request, redirect }) => {
  // Dev-only, on top of the integration injecting it in dev alone.
  if (readEnv().appEnvironment !== "development") {
    return new Response(null, { status: 404 });
  }

  const candidate = await readCandidate(params.slug!);
  if (!candidate) return new Response(null, { status: 404 });

  const form = await request.formData();
  const solutionTags = toggleRouteTag(
    candidate,
    form.get("moves") as string,
    form.get("toggle") as string,
  );
  await writeCandidate({ ...candidate, solutionTags });

  return redirect(
    `/candidates/${candidate.slug}${new URL(request.url).search}`,
    303,
  );
};
