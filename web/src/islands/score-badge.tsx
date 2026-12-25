import type { Signal } from "@preact/signals";
import { clsx } from "clsx/lite";

import { MoveScore } from "@/islands/move-score.tsx";

type ScoreBadgeProps = {
  minMoves: number;
  href: Signal<string>;
  /** A fixed count instead of the URL's moves, see `MoveScore` */
  moves?: number | null;
  /** "–" for the target until the player has solved the puzzle. */
  hideMinMoves?: boolean;
  /** The player's best on the puzzle, in place of the shortest. */
  bestMoves?: number;
  /** Throwaway look: no box, just the count. */
  bare?: boolean;
  /** Throwaway look: the target a step smaller. */
  smallTarget?: boolean;
  className?: string;
};

/** While playing: moves played over your best, or the shortest. */
export function ScoreBadge({
  minMoves,
  href,
  moves,
  hideMinMoves,
  bestMoves,
  bare,
  smallTarget,
  className,
}: ScoreBadgeProps) {
  return (
    <span
      className={clsx(
        "difficulty-badge relative flex items-stretch overflow-hidden",
        "leading-loose tracking-wider",
        bare ? "text-3 text-text-2" : "rounded-2 text-4 lg:text-3 bg-raised-1",
        className,
      )}
    >
      <span
        className={clsx(
          // 71px at the badge's 20px text, scaling with it
          "grid place-items-center text-center cursor-help",
          !bare && "px-2 min-w-[3.55em] bg-raised-2",
        )}
        title={
          bestMoves !== undefined
            ? "moves played / your best"
            : hideMinMoves
              ? "moves played / no solves yet"
              : "moves played / shortest possible path"
        }
      >
        <MoveScore
          href={href}
          moves={moves}
          minMoves={minMoves}
          hideMinMoves={hideMinMoves}
          best={bestMoves}
          smallTarget={
            smallTarget ? (bare ? "text-2" : "text-3 lg:text-2") : undefined
          }
        />
      </span>
    </span>
  );
}
