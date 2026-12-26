import { getLevel } from "@/game/levels.ts";
import {
  type AvailableEntry,
  getAvailableEntries,
  getPuzzle,
  getPuzzleManifest,
  getTodaysPuzzle,
} from "@/game/loader.ts";
import { isSolved, type PlayerProgress } from "@/game/progress.ts";
import type { ScoreProgress } from "@/game/score.ts";
import type { PuzzleManifestEntry } from "@/game/types.ts";

type RecommendationPool = {
  manifest: Pick<PuzzleManifestEntry, "slug" | "onboardingLevel">[];
  entries: Pick<AvailableEntry, "slug" | "minMoves" | "isFuture">[];
  dailySlug?: string;
  daySet?: string[];
  // The puzzle being left, which may not be recorded as played.
  current?: string;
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
  picks: Pick<RecommendationPool, "daySet" | "current">,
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
    ...picks,
  });

  const puzzle = await getPuzzle(slug);
  if (!puzzle) throw new Error(`Unable to get recommended puzzle: ${slug}`);
  return puzzle;
}

/**
 * The slug to recommend:
 *
 *  - tutorial not done → the tutorial
 *  - then the first unsolved onboarding puzzle, until any other is solved
 *  - everything perfected (today's daily and the current puzzle aside) → "loke"
 *  - otherwise → a random unplayed puzzle from the day's set, else any
 *    unplayed, else a random non-optimal one, never today's daily
 *
 * The current puzzle is never picked, "loke" aside.
 */
export function pickRecommendedSlug(
  player: { tutorialDone: boolean },
  solved: Pick<PlayerProgress, "progress" | "levels">,
  pool: RecommendationPool,
): string {
  const { manifest, entries, dailySlug, random = Math.random } = pool;
  const { daySet = [], current } = pool;
  const { progress } = solved;

  const onboarding = pickOnboardingSlug(player, progress, {
    manifest,
    current,
  });
  if (onboarding) return onboarding;

  // Only released boards count. Locally the available list carries the whole
  // schedule, and a puzzle nobody could have played is neither perfected nor
  // worth recommending.
  const released = entries.filter((entry) => !entry.isFuture);

  const playedSlugs = released
    .filter((entry) => entry.slug in progress)
    .map((entry) => entry.slug);

  const optimalSlugs = listPerfected(released, solved);

  // Endgame: everything available (besides today's daily, which is shown on its
  // own card) is perfected. Recommend loke even if today's daily is still
  // unsolved — otherwise every puzzle is excluded and we 500.
  const nothingLeftToPerfect = released
    .filter((entry) => entry.minMoves && entry.slug !== dailySlug)
    .every((entry) => optimalSlugs.includes(entry.slug));

  if (nothingLeftToPerfect) return "loke";

  const pick = (excludeSlugs: string[], from = released) => {
    const candidates = from
      .filter((entry) => entry.slug !== dailySlug && entry.slug !== current)
      .filter((entry) => !excludeSlugs.includes(entry.slug));
    return candidates[Math.floor(random() * candidates.length)]?.slug;
  };

  const inSet = released.filter((entry) => daySet.includes(entry.slug));
  return (
    pick(playedSlugs, inSet) ??
    pick(playedSlugs) ??
    pick(optimalSlugs) ??
    "loke"
  );
}

// Perfected means at the authored level: a lower one plays only the end.
function listPerfected(
  entries: RecommendationPool["entries"],
  { progress, levels }: Pick<PlayerProgress, "progress" | "levels">,
): string[] {
  return entries
    .filter(
      (entry) =>
        levels[entry.slug] === getLevel(entry.minMoves) &&
        progress[entry.slug] === entry.minMoves,
    )
    .map((entry) => entry.slug);
}

/** The tutorial until it is done, then the first unsolved onboarding puzzle. */
function pickOnboardingSlug(
  player: { tutorialDone: boolean },
  progress: PlayerProgress["progress"],
  { manifest, current }: Pick<RecommendationPool, "manifest" | "current">,
): string | undefined {
  if (!player.tutorialDone) {
    const tutorial = manifest.find((entry) => entry.onboardingLevel === 1);
    if (!tutorial) throw new Error("Unable to get tutorial puzzle");
    return tutorial.slug;
  }

  return listUnsolvedOnboarding(progress, manifest).find(
    (slug) => slug !== current,
  );
}

/**
 * The unsolved onboarding puzzles past the tutorial, in order. They are for
 * right after it: none once any other puzzle is solved.
 */
function listUnsolvedOnboarding(
  progress: PlayerProgress["progress"],
  manifest: RecommendationPool["manifest"],
): string[] {
  const onboarding = manifest
    .filter((entry) => entry.onboardingLevel)
    .toSorted((a, b) => (a.onboardingLevel ?? 0) - (b.onboardingLevel ?? 0));
  const isPast = Object.keys(progress).some(
    (solved) => !onboarding.some(({ slug }) => slug === solved),
  );
  if (isPast) return [];

  return onboarding
    .filter((entry) => entry.onboardingLevel !== 1)
    .map((entry) => entry.slug)
    .filter((slug) => !(slug in progress));
}

const DAY_SET_SIZE = 10;

type DaySetPool = {
  manifest: Pick<
    PuzzleManifestEntry,
    "slug" | "number" | "onboardingLevel" | "hidden"
  >[];
  // Today's puzzle number
  today: number;
  // Returns [0, 1), like Math.random
  random?: () => number;
};

/**
 * The day's set: up to ten unsolved puzzles, onboarding first and the rest
 * random among the released, then the daily.
 */
export function pickDaySet(
  solved: Pick<PlayerProgress, "progress">,
  pool: DaySetPool,
): string[] {
  const { manifest, today, random = Math.random } = pool;
  const [daily, ...earlier] = manifest
    .filter((entry) => !entry.hidden && (entry.number ?? 0) <= today)
    .toSorted((a, b) => (b.number ?? 0) - (a.number ?? 0));

  const picks = listUnsolvedOnboarding(solved.progress, manifest);
  const rest = earlier
    .map((entry) => entry.slug)
    .filter((slug) => !(slug in solved.progress));
  while (picks.length < DAY_SET_SIZE && rest.length) {
    picks.push(...rest.splice(Math.floor(random() * rest.length), 1));
  }

  return [...picks, daily.slug];
}

/** The puzzles a device keeps, in the order it saves them. */
export type DeviceList = {
  /** The unsolved ones right after the tutorial, in order; they never come back. */
  onboarding: string[];
  /** The unsolved released ones, newest first. */
  unsolved: string[];
  /** The solved released ones, with their stars. */
  solved: ScoreProgress;
};

/** All released puzzles, and the onboarding ones still to be solved. */
export function listForDevice(
  { progress, score }: Pick<PlayerProgress, "progress" | "score">,
  { manifest, today }: Pick<DaySetPool, "manifest" | "today">,
): DeviceList {
  const isDone = (slug: string) => isSolved(slug, { progress, score });
  const released = manifest
    .filter(({ number, hidden }) => number && !hidden && number <= today)
    .toSorted((a, b) => (b.number ?? 0) - (a.number ?? 0))
    .map((entry) => entry.slug);
  const solved = released.filter(isDone);

  return {
    onboarding: listUnsolvedOnboarding(progress, manifest).filter(
      (slug) => !isDone(slug),
    ),
    unsolved: released.filter((slug) => !isDone(slug)),
    solved: Object.fromEntries(solved.map((slug) => [slug, score[slug] ?? []])),
  };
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
