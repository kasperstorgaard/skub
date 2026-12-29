import { PioneerMark } from "@/components/pioneer-mark.tsx";
import { Stars } from "@/components/stars.tsx";
import type { Level } from "@/game/levels.ts";
import { getUrlStars } from "@/game/score.ts";
import type { Move, Puzzle } from "@/game/types.ts";

type Props = {
  puzzle: Pick<Puzzle, "minMoves">;
  solve: { moves: Move[]; level: Level | null };
  isPioneer?: boolean;
  draw?: boolean;
};

/** What the solve just made earned: its stars, and pioneer left of them. */
export function SolveMarks({ puzzle, solve, isPioneer, draw }: Props) {
  const kinds = getUrlStars(puzzle, solve);
  const count = kinds.filter((kind) => kind !== "first").length;
  return (
    <span
      className="flex shrink-0 items-center gap-2 text-[calc(var(--text-fl-2)*1.25)]"
      style={{ "--n": count }}
    >
      {isPioneer && <PioneerMark className="text-ui-3" draw={draw} />}
      <Stars kinds={kinds} draw={draw} />
    </span>
  );
}
