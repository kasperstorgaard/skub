import type { PuzzleManifestEntry } from "@/game/types.ts";

/** The slug of the puzzle numbered `today + 1`, or undefined when none is queued. */
export function getNextDailySlug(
  manifest: Pick<PuzzleManifestEntry, "slug" | "number" | "hidden">[],
  today: number,
): string | undefined {
  return manifest.find((entry) => !entry.hidden && entry.number === today + 1)
    ?.slug;
}
