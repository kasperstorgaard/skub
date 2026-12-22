import { shortHash } from "@/game/scoring.ts";
import { getCorpusHashes } from "@/server/puzzles.ts";

let cache: string[] | undefined;

/** Short hashes of every shipped board, for the editor to refuse them. */
export async function getCorpusKeys(): Promise<string[]> {
  cache ??= [...(await getCorpusHashes())].map(shortHash);
  return cache;
}
