import type { PlayerProgress } from "@/game/progress.ts";
import { pickRecommendedPuzzle } from "@/game/recommendation.ts";
import { isTutorialDone } from "@/game/tutorial.ts";
import type { Profile } from "@/server/cookies.ts";

/** Where "Play one more" goes: the recommended puzzle, or home. */
export async function getNextHref(
  profile: Pick<Profile, "tutorialDone">,
  solved: Pick<PlayerProgress, "progress" | "levels" | "score">,
  picks: { daySet: string[]; current?: string },
): Promise<string> {
  try {
    const tutorialDone = isTutorialDone(profile, solved);
    const puzzle = await pickRecommendedPuzzle({ tutorialDone }, solved, picks);
    return `/puzzles/${puzzle.slug}`;
  } catch (error) {
    // Play one more goes home rather than failing the dialog
    console.error("Play next pick failed", error);
    return "/";
  }
}
