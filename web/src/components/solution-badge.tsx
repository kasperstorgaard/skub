import { clsx } from "clsx/lite";

import { Icon } from "@/components/icon.tsx";
import { Warning } from "@/components/icons/warning.ts";
import type { SolveState } from "@/game/solver.ts";

type SolutionBadgeProps = {
  /** The shortest solution's length; 0 while unknown. */
  minMoves: number;
  /** Where the solve is, if one is waiting, running or has failed. */
  state?: SolveState;
  className?: string;
};

/** The editor's badge: the shortest solution's length, kept live as the board is solved. */
export function SolutionBadge({
  minMoves,
  state,
  className,
}: SolutionBadgeProps) {
  const unsolved =
    state?.type === "error" &&
    (state.reason === "budget" || state.reason === "unsolvable");
  const error = state?.type === "error" && !unsolved;
  const busy = state?.type === "waiting" || state?.type === "solving";

  return (
    <span
      className={clsx(
        "difficulty-badge flex items-stretch overflow-hidden leading-loose",
        "border-2 border-link rounded-2 tracking-wider",
        "text-3 lg:text-2",
        className,
      )}
    >
      <span
        className={clsx(
          "flex items-center justify-center h-[2em] min-w-[2em] px-2 bg-surface-3",
          busy && "tabular-nums animate-blink",
        )}
        role="status"
        aria-label={getTitle(state)}
        title={getTitle(state)}
      >
        {error && <Icon icon={Warning} />}
        {unsolved && "∅"}
        {state?.type === "waiting" && "…"}
        {state?.type === "solving" && (state.depth || "…")}
        {!state && (minMoves || "—")}
      </span>
    </span>
  );
}

function getTitle(state?: SolveState) {
  switch (state?.type) {
    case "waiting":
      return "waiting to solve";
    case "solving":
      return `searching depth ${state.depth}`;
    case "error":
      return state.message;
    default:
      return "shortest possible path";
  }
}
