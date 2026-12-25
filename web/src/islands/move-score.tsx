import type { Signal } from "@preact/signals";

import { decodeStateOrEmpty } from "@/game/url.ts";

type MoveScoreProps = {
  href: Signal<string>;
  /** A fixed count instead of the URL's, e.g. a best solve; null for none */
  moves?: number | null;
  minMoves?: number;
  /** Show "–" for the target until the puzzle is solved: no solves yet. */
  hideMinMoves?: boolean;
  /** The player's best, in place of the shortest. */
  best?: number;
  /** The target a step smaller than the moves played. */
  smallTarget?: boolean;
};

/** Moves played over the player's best or the shortest, e.g. "3/10" or "3/–". */
export function MoveScore({
  href,
  moves,
  minMoves,
  hideMinMoves,
  best,
  smallTarget,
}: MoveScoreProps) {
  const state = decodeStateOrEmpty(href.value);
  const played = Math.min(state.moves.length, state.cursor ?? 0);
  // No moves yet reads as a dash, not a zero.
  const count = moves === undefined ? played || "–" : (moves ?? "–");

  return (
    <span className="tabular-nums tracking-widest">
      {count}
      <span className="mx-[0.1em]">/</span>
      {/* The player's count leads; the target sits back */}
      <span className={smallTarget ? "text-[0.8em] opacity-50" : "opacity-50"}>
        {hideMinMoves ? "–" : (best ?? (minMoves || "–"))}
      </span>
    </span>
  );
}
