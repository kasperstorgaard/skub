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
  /** The size class a step smaller than the moves played: the target shows raised, like a price's cents. */
  smallTarget?: string;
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

  const target = hideMinMoves ? "–" : (best ?? (minMoves || "–"));

  // Like a price's cents: the slash and target a step smaller, top-aligned.
  if (smallTarget) {
    return (
      <span className="tabular-nums tracking-widest">
        {count}
        <span className={`align-top leading-none ${smallTarget}`}>
          <span className="mx-[0.1em]">/</span>
          {target}
        </span>
      </span>
    );
  }

  return (
    <span className="tabular-nums tracking-widest">
      {count}
      <span className="mx-[0.1em]">/</span>
      {/* The player's count leads; the target sits back */}
      <span className="opacity-50">{target}</span>
    </span>
  );
}
