import { bridgeOrigin } from "virtual:authoring-bridge";

import { parsePuzzle } from "@/game/parser.ts";
import type { Puzzle } from "@/game/types.ts";

const url = (name: string) => `${bridgeOrigin}/__authoring/fs/puzzles${name}`;

/** Every shipped puzzle, read off disk through the dev bridge. */
export async function readPuzzles(): Promise<Puzzle[]> {
  const response = await fetch(url(""));
  if (!response.ok) throw new Error(`Authoring bridge: ${response.status}`);
  const files: { name: string; text: string }[] = await response.json();
  return files.map(({ text }) => parsePuzzle(text));
}

/** Creates a puzzle file, never overwriting one: false when the slug is already shipped. */
export async function createPuzzle(
  slug: string,
  markdown: string,
): Promise<boolean> {
  const response = await fetch(url(`/${encodeURIComponent(slug)}.md`), {
    method: "PUT",
    body: markdown,
  });
  if (response.status === 409) return false;
  if (!response.ok) throw new Error(`Authoring bridge: ${response.status}`);
  return true;
}

/** Replaces the manifest the Deno app reads. */
export async function writeManifest(json: string): Promise<void> {
  const response = await fetch(url("/manifest.json"), {
    method: "PUT",
    body: json,
  });
  if (!response.ok) throw new Error(`Authoring bridge: ${response.status}`);
}
