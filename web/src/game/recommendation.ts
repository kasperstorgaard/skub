import { getLevel } from "@/game/levels.ts";
import {
  type AvailableEntry,
  getAvailableEntries,
  getPuzzle,
  getPuzzleManifest,
  getTodaysPuzzle,
} from "@/game/loader.ts";
import type { PlayerProgress } from "@/game/progress.ts";
import type { PuzzleManifestEntry } from "@/game/types.ts";

type RecommendationPool = {
  manifest: Pick<PuzzleManifestEntry, "slug" | "onboardingLevel">[];
  entries: Pick<AvailableEntry, "slug" | "minMoves" | "isFuture">[];
  dailySlug?: string;
  // Returns [0, 1), like Math.random
  random?: () => number;
};

/**
 * Picks the puzzle to recommend to the user — the "what should I play next"
 * answer shared between the home page card and the celebration's Play one
 * more. See {@link pickRecommendedSlug} for the rules.
 */
export async function pickRecommendedPuzzle(
  player: { tutorialDone: boolean },
  solved: Pick<PlayerProgress, "progress" | "levels">,
) {
  const [manifest, entries, daily] = await Promise.all([
    getPuzzleManifest(),
    getAvailableEntries(),
    getTodaysPuzzle(),
  ]);

  const slug = pickRecommendedSlug(player, solved, {
    manifest,
    entries,
    dailySlug: daily?.slug,
  });

  const puzzle = await getPuzzle(slug);
  if (!puzzle) throw new Error(`Unable to get recommended puzzle: ${slug}`);
  return puzzle;
}

/**
 * The slug to recommend:
 *
 *  - tutorial not done → the tutorial
 *  - then the first unsolved onboarding puzzle
 *  - everything perfected (or only today's daily left) → "loke"
 *  - otherwise → a random unplayed puzzle, else a random non-optimal one,
 *    never today's daily
 */
export function pickRecommendedSlug(
  player: { tutorialDone: boolean },
  solved: Pick<PlayerProgress, "progress" | "levels">,
  pool: RecommendationPool,
): string {
  const { manifest, entries, dailySlug, random = Math.random } = pool;
  const { progress, levels } = solved;

  const onboarding = pickOnboardingSlug(player, progress, manifest);
  if (onboarding) return onboarding;

  // Only released boards count. Locally the available list carries the whole
  // schedule, and a puzzle nobody could have played is neither perfected nor
  // worth recommending.
  const released = entries.filter((entry) => !entry.isFuture);

  const playedSlugs = released
    .filter((entry) => entry.slug in progress)
    .map((entry) => entry.slug);

  // Perfected means at the authored level: a lower one plays only the end.
  const optimalSlugs = released
    .filter(
      (entry) =>
        levels[entry.slug] === getLevel(entry.minMoves) &&
        progress[entry.slug] === entry.minMoves,
    )
    .map((entry) => entry.slug);

  // Endgame: everything available (besides today's daily, which is shown on its
  // own card) is perfected. Recommend loke even if today's daily is still
  // unsolved — otherwise every puzzle is excluded and we 500.
  const nothingLeftToPerfect = released
    .filter((entry) => entry.minMoves && entry.slug !== dailySlug)
    .every((entry) => optimalSlugs.includes(entry.slug));

  if (nothingLeftToPerfect) return "loke";

  const pick = (excludeSlugs: string[]) => {
    const candidates = released
      .filter((entry) => entry.slug !== dailySlug)
      .filter((entry) => !excludeSlugs.includes(entry.slug));
    return candidates[Math.floor(random() * candidates.length)]?.slug;
  };

  const slug = pick(playedSlugs) ?? pick(optimalSlugs);
  if (!slug) throw new Error("Unable to get random puzzle");
  return slug;
}

/** The tutorial until it is done, then the first unsolved onboarding puzzle. */
function pickOnboardingSlug(
  player: { tutorialDone: boolean },
  progress: PlayerProgress["progress"],
  manifest: RecommendationPool["manifest"],
): string | undefined {
  if (!player.tutorialDone) {
    const tutorial = manifest.find((entry) => entry.onboardingLevel === 1);
    if (!tutorial) throw new Error("Unable to get tutorial puzzle");
    return tutorial.slug;
  }

  return manifest
    .filter((entry) => (entry.onboardingLevel ?? 0) > 1)
    .toSorted((a, b) => (a.onboardingLevel ?? 0) - (b.onboardingLevel ?? 0))
    .find((entry) => !(entry.slug in progress))?.slug;
}

/**
 * What an unnumbered onboarding puzzle is called in a title's lead or a card's
 * tagline: the tutorial (itself named "Tutorial"), then starter and quick ones.
 */
export function getOnboardingLabel(level: number) {
  if (level === 1) return "Learn the basics";
  if (level === 2) return "Starter puzzle";
  return "Quick puzzle";
}
