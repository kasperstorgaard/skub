import { clsx } from "clsx/lite";

import { LEVEL_NAMES, type Level } from "@/game/levels.ts";

type LevelLabelProps = {
  level: Level;
  className?: string;
};

// Full class names, so Tailwind finds them.
const TONES = {
  easy: "text-teal-4",
  medium: "text-violet-5",
  hard: "text-orange-6",
} as const;

/** The level a board is played at: semibold text in the level's tone. */
export function LevelLabel({ level, className }: LevelLabelProps) {
  return (
    <p
      className={clsx(
        "text-3 font-semibold leading-loose",
        TONES[level],
        className,
      )}
    >
      <span className="sr-only">Level: </span>
      {LEVEL_NAMES[level]}
    </p>
  );
}
