import { bridgeOrigin } from "virtual:authoring-bridge";

import { type Candidate, parseCandidate } from "@/game/candidates.ts";

/** Every stored candidate, read through the dev bridge; unparsable files are skipped. */
export async function readCandidates(): Promise<Candidate[]> {
  const response = await fetch(`${bridgeOrigin}/__authoring/fs/candidates`);
  if (!response.ok) throw new Error(`Authoring bridge: ${response.status}`);
  const files: { name: string; text: string }[] = await response.json();

  const candidates: Candidate[] = [];
  for (const { name, text } of files) {
    try {
      candidates.push(parseCandidate(text));
    } catch (error) {
      console.warn(`Skipping unparsable candidate ${name}`, error);
    }
  }
  return candidates;
}
