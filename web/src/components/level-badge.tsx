import { clsx } from "clsx/lite";

import { getMovesLabel, LEVEL_NAMES, type Level } from "@/game/levels.ts";
import { getLevelOpenHref } from "@/game/url.ts";

type Props = {
  /** The board's level; unset, only the count shows. */
  level?: Level;
  /** Moves played; at 0 the best shows, in grey. */
  moves: number;
  /** The player's best at the level. */
  best?: number;
  /** The board's URL, to open the picker on; unset, it isn't a button. */
  href?: string;
};

// A quiet button in two halves; on mobile it is only as wide as they are
const FRAME = "btn items-stretch gap-0 p-0 min-w-0 shrink-0";
const HALF = "grid place-items-center px-[0.8em] py-[0.45em]";

/** The board's level and the moves: what a board shows beside its name. */
export function LevelBadge({ level, moves, best, href }: Props) {
  const label = getMovesLabel({ level, moves, best });
  const halves = (
    <>
      {level && (
        <>
          <span className={HALF}>{LEVEL_NAMES[level]}</span>
          <span className="w-0.5 bg-current opacity-20" />
        </>
      )}
      <span
        className={clsx(
          HALF,
          "min-w-[2.9em] tabular-nums",
          moves ? "text-text-1" : "opacity-50",
        )}
      >
        {moves || best || "–"}
      </span>
    </>
  );

  return href ? (
    <a
      href={getLevelOpenHref(href)}
      aria-label={label}
      className={FRAME}
      data-variant="quiet"
    >
      {halves}
    </a>
  ) : (
    <div
      role="group"
      aria-label={label}
      className={clsx(FRAME, "pointer-events-none")}
      data-variant="quiet"
    >
      {halves}
    </div>
  );
}
