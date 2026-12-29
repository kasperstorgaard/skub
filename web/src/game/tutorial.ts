import { isValidSolution, resolveMoves } from "@/game/board.ts";
import type { PlayerProgress } from "@/game/progress.ts";
import { encodeMoves } from "@/game/strings.ts";
import type { Board, Move } from "@/game/types.ts";

export const TUTORIAL_PATH = "/puzzles/tutorial";

/** The tutorial's solution, as the replay plays it: no solver runs on the page. */
export const TUTORIAL_SOLUTION: Move[] = [
  [
    { x: 5, y: 4 },
    { x: 2, y: 4 },
  ],
  [
    { x: 0, y: 2 },
    { x: 2, y: 2 },
  ],
  [
    { x: 2, y: 4 },
    { x: 2, y: 3 },
  ],
];

// Not in recommendation.ts: it imports the loader, and pages ship this
/**
 * What an unnumbered onboarding puzzle is called in a title's lead or a card's
 * tagline: the tutorial (itself named "Tutorial"), then starter and quick ones.
 */
export function getOnboardingLabel(level: number) {
  if (level === 1) return "Learn the basics";
  if (level === 2) return "Starter puzzle";
  return "Quick puzzle";
}

/**
 * The tutorial board still solves with `TUTORIAL_SOLUTION`.
 * @lintignore Grandfathered: only its test calls it.
 */
export function isTutorialSolution(board: Board) {
  return isValidSolution(resolveMoves(board, TUTORIAL_SOLUTION));
}

/**
 * Whether the tutorial is behind the player: finished, or any puzzle solved at
 * any level. Every solve leaves stars in the progress cookie.
 */
export function isTutorialDone(
  profile: { tutorialDone?: boolean },
  solved: Pick<PlayerProgress, "score">,
): boolean {
  return !!profile.tutorialDone || Object.keys(solved.score).length > 0;
}

const STEPS = ["welcome", "pieces"] as const;

export type TutorialStep = (typeof STEPS)[number] | "replay" | "solved";

/** The board is being played: solving was entered, or a piece is picked or has moved. */
export function isTutorialPlaying(
  params: URLSearchParams,
  { moves }: { moves: Move[] },
) {
  return (
    params.get("mode") === "solve" || params.has("active") || moves.length > 0
  );
}

/**
 * The dialog the tutorial shows: the replay's, then the solved board's, else
 * the step the URL names, and the welcome for a bare visit. Solving (`?mode=solve`) and a
 * board played in place have none.
 */
export function getTutorialStep(
  params: URLSearchParams,
  { solved, moves }: { solved: boolean; moves: Move[] },
): TutorialStep | null {
  if (params.get("mode") === "replay") return "replay";
  if (solved) return "solved";
  const step = STEPS.find((value) => value === params.get("tutorial_step"));
  if (step) return step;

  return isTutorialPlaying(params, { moves }) ? null : "welcome";
}

/** The tutorial's page for a step, or for solving it. */
export function getTutorialHref(target: (typeof STEPS)[number] | "solve") {
  const params =
    target === "solve"
      ? new URLSearchParams({ mode: "solve" })
      : new URLSearchParams({ tutorial_step: target });
  return `${TUTORIAL_PATH}?${params}`;
}

/** The tutorial replaying a solution, ending on its dialog. */
export function getTutorialReplayHref(moves: Move[]) {
  const params = new URLSearchParams({
    mode: "replay",
    moves: encodeMoves(moves),
  });
  return `${TUTORIAL_PATH}?${params}`;
}
