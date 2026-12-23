import type { APIRoute } from "astro";

import { readCandidate, writeCandidate } from "@/authoring/candidate-file.ts";
import {
  createPuzzle,
  readPuzzles,
  writeManifest,
} from "@/authoring/puzzle-files.ts";
import { readCandidates } from "@/authoring/read-candidates.ts";
import { promoteTarget } from "@/game/candidates.ts";
import { formatPuzzle } from "@/game/formatter.ts";
import {
  buildManifest,
  buildPuzzle,
  nextPuzzleNumber,
  pickName,
  promoteErrorHref,
  takenSlugs,
} from "@/game/promote.ts";
import { readEnv } from "@/server/read-env.ts";

/** Ships a candidate as a new puzzle: writes it and the manifest, then marks the candidate promoted. */
export const POST: APIRoute = async ({ params, request, redirect }) => {
  // Dev-only, on top of the integration injecting it in dev alone.
  if (readEnv().appEnvironment !== "development") {
    return new Response(null, { status: 404 });
  }

  const candidate = await readCandidate(params.slug!);
  if (!candidate) return new Response(null, { status: 404 });

  const page = `/candidates/${candidate.slug}`;
  if (candidate.promotedAs) return redirect(page, 303);

  const puzzles = await readPuzzles();
  const taken = takenSlugs(
    puzzles.map((puzzle) => puzzle.slug),
    (await readCandidates()).map((stored) => stored.slug),
    candidate.slug,
  );
  const target = promoteTarget(candidate, { takenSlugs: taken });
  if (target.type === "shipped") return redirect(page, 303);

  let picked: { name: string; slug: string };
  if (target.type === "ask") {
    const typed = (await request.formData()).get("name");
    const result = pickName(typed as string | null, taken);
    if ("error" in result) return redirect(promoteErrorHref(page, result), 303);
    picked = result;
  } else {
    picked = target;
  }

  const puzzle = buildPuzzle(candidate, {
    number: nextPuzzleNumber(puzzles),
    name: picked.name,
    slug: picked.slug,
    createdAt: new Date(),
  });

  // Never overwrites: shipped puzzles are immutable. A taken file means the corpus changed under us.
  if (!(await createPuzzle(puzzle.slug, formatPuzzle(puzzle)))) {
    return new Response(`${puzzle.slug} is already shipped`, { status: 409 });
  }
  await writeManifest(
    JSON.stringify(buildManifest([...puzzles, puzzle]), null, 2),
  );
  await writeCandidate({ ...candidate, promotedAs: puzzle.slug });

  return redirect(page, 303);
};

export const ALL: APIRoute = () =>
  new Response(null, { status: 405, headers: { allow: "POST" } });
