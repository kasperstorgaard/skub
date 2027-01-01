import { PioneerMark } from "@/components/pioneer-mark.tsx";
import { Stars } from "@/components/stars.tsx";
import type { Level } from "@/game/levels.ts";
import { getUrlStars } from "@/game/score.ts";
import type { Move, Puzzle } from "@/game/types.ts";

type Props = {
  puzzle: Pick<Puzzle, "minMoves">;
  solve: { moves: Move[]; level: Level | null };
  isPioneer?: boolean;
  /** The celebration's entrance: the stars fly in, then pioneer draws in. */
  flyStarts?: readonly (readonly [number, number])[];
};

/** What the solve just made earned: its stars, and pioneer left of them. */
export function SolveMarks({ puzzle, solve, isPioneer, flyStarts }: Props) {
  const score = getUrlStars(puzzle, solve);
  return (
    <span
      className="flex shrink-0 items-center gap-2 text-[calc(var(--text-fl-2)*1.25)]"
      style={{ "--n": score.stars }}
    >
      {isPioneer && <PioneerMark className="text-ui-1" draw={!!flyStarts} />}
      <Stars score={score} flyStarts={flyStarts} />
    </span>
  );
}
