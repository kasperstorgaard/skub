import { clsx } from "clsx/lite";

import { LEVEL_NAMES, type Level } from "@/game/levels.ts";

type LevelLabelProps = {
  level: Level;
  className?: string;
};

/** The level a board is played at, as quiet text: a status, not a control. */
export function LevelLabel({ level, className }: LevelLabelProps) {
  return (
    <p className={clsx("text-1 leading-loose text-text-2", className)}>
      <span className="sr-only">Level: </span>
      {LEVEL_NAMES[level]}
    </p>
  );
}
