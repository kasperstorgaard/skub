import { PioneerMark } from "@/components/pioneer-mark.tsx";
import { Stars } from "@/components/stars.tsx";
import type { Level } from "@/game/levels.ts";
import type { Region } from "@/game/region.ts";
import { getUrlStars } from "@/game/score.ts";
import type { Move, Puzzle } from "@/game/types.ts";

type Props = {
  puzzle: Pick<Puzzle, "minMoves">;
  solve: { moves: Move[]; level: Level | null };
  isPioneer?: boolean;
  /** The viewer's, for the pioneer mark. */
  region?: Region;
  draw?: boolean;
};

/** What the solve just made earned: its stars, and pioneer left of them. */
export function SolveMarks({ puzzle, solve, isPioneer, region, draw }: Props) {
  const score = getUrlStars(puzzle, solve);
  return (
    <span
      className="flex shrink-0 items-center gap-2 text-[calc(var(--text-fl-2)*1.25)]"
      style={{ "--n": score.stars }}
    >
      {isPioneer && (
        <PioneerMark region={region} className="text-ui-1" draw={draw} />
      )}
      <Stars score={score} draw={draw} />
    </span>
  );
}
