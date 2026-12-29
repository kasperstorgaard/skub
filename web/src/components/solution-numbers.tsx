import { clsx } from "clsx/lite";

import type { SolutionStop } from "@/game/solution-path.ts";

type SolutionNumbersProps = {
  stops: SolutionStop[];
};

/** Each stop's move numbers. Above the pieces, so a move back stays readable. */
export function SolutionNumbers({ stops }: SolutionNumbersProps) {
  return stops.map(({ x, y, moves }) => (
    <span
      key={`${x}-${y}`}
      className={clsx(
        "relative col-[calc(var(--x)+1)] row-[calc(var(--y)+1)] place-self-start justify-self-end",
        "px-0.5 py-px rounded-1 pointer-events-none",
        "bg-gray-12 text-0 leading-none text-gray-1",
      )}
      role="img"
      aria-label={`Move ${moves.join(", ")}`}
      style={{ "--x": x, "--y": y }}
    >
      {moves.join(",")}
    </span>
  ));
}
