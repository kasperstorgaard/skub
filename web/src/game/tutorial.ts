import type { Move } from "@/game/types.ts";

export const TUTORIAL_PATH = "/puzzles/tutorial";

const STEPS = ["welcome", "pieces"] as const;

export type TutorialStep = (typeof STEPS)[number] | "solved";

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
 * The dialog the tutorial shows: the solved board's, else the step the URL
 * names, and the welcome for a bare visit. Solving (`?mode=solve`) and a
 * board played in place have none.
 */
export function getTutorialStep(
  params: URLSearchParams,
  { solved, moves }: { solved: boolean; moves: Move[] },
): TutorialStep | null {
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
