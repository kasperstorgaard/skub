import { clsx } from "clsx/lite";

import { LEVEL_NAMES, type Level } from "@/game/levels.ts";
import { getLevelOpenHref } from "@/game/url.ts";

type Props = {
  /** The board's URL: the link keeps its moves. */
  href: string;
  /** The board's level. */
  level: Level;
  className?: string;
};

/** Names the board's level and opens the picker. Placeholder look. */
export function LevelLink({ href, level, className }: Props) {
  return (
    <a
      href={getLevelOpenHref(href)}
      aria-label={`Level: ${LEVEL_NAMES[level]}`}
      className={clsx("link text-center text-1 print:hidden", className)}
    >
      {LEVEL_NAMES[level]}
    </a>
  );
}
