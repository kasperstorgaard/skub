import { clsx } from "clsx/lite";

import type { Level } from "@/game/levels.ts";

const LABELS: Record<Level, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

type LevelLabelProps = {
  level: Level;
  className?: string;
};

/** The level a board is played at, as quiet text: a status, not a control. */
export function LevelLabel({ level, className }: LevelLabelProps) {
  return (
    <span className={clsx("text-1 leading-loose text-text-2", className)}>
      {LABELS[level]}
    </span>
  );
}
