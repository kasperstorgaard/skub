import type { PlayerProgress } from "@/game/progress.ts";
import { pickRecommendedPuzzle } from "@/game/recommendation.ts";
import { isTutorialDone } from "@/game/tutorial.ts";
import type { Profile } from "@/server/cookies.ts";

/** Where "Play one more" goes: the recommended puzzle, or home. */
export async function getNextHref(
  profile: Pick<Profile, "tutorialDone">,
  solved: Pick<PlayerProgress, "progress" | "levels" | "score">,
): Promise<string> {
  try {
    return `/puzzles/${(await pickRecommendedPuzzle({ tutorialDone: isTutorialDone(profile, solved) }, solved)).slug}`;
  } catch (error) {
    // Play one more goes home rather than failing the dialog
    console.error("Play next pick failed", error);
    return "/";
  }
}
