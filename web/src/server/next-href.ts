import type { PlayerProgress } from "@/game/progress.ts";
import { pickRecommendedPuzzle } from "@/game/recommendation.ts";
import type { Profile } from "@/server/cookies.ts";

/** Where "Play one more" goes: the recommended puzzle, or home. */
export async function getNextHref(
  profile: Pick<Profile, "skillLevel">,
  solved: Pick<PlayerProgress, "progress" | "levels">,
): Promise<string> {
  try {
    return `/puzzles/${(await pickRecommendedPuzzle({ tutorialDone: profile.skillLevel !== null }, solved)).slug}`;
  } catch (error) {
    // Play one more goes home rather than failing the dialog
    console.error("Play next pick failed", error);
    return "/";
  }
}
