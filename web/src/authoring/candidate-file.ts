import { bridgeOrigin } from "virtual:authoring-bridge";

import {
  type Candidate,
  formatCandidate,
  parseCandidate,
} from "@/game/candidates.ts";

const url = (slug: string) =>
  `${bridgeOrigin}/__authoring/fs/candidates/${encodeURIComponent(slug)}.md`;

/** One stored candidate through the dev bridge, or null when there's no file. */
export async function readCandidate(slug: string): Promise<Candidate | null> {
  const response = await fetch(url(slug));
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Authoring bridge: ${response.status}`);
  return parseCandidate(await response.text());
}

/** Writes the whole candidate file back through the dev bridge. */
export async function writeCandidate(candidate: Candidate): Promise<void> {
  const response = await fetch(url(candidate.slug), {
    method: "PUT",
    body: formatCandidate(candidate),
  });
  if (!response.ok) throw new Error(`Authoring bridge: ${response.status}`);
}
