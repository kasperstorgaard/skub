import { clsx } from "clsx/lite";

import { LEVEL_NAMES, type Level } from "@/game/levels.ts";

type LevelLabelProps = {
  level: Level;
  className?: string;
};

// Full class names, so Tailwind finds them.
const TONES = {
  easy: {
    text: "text-teal-4",
    tint: "bg-teal-4/30",
    outline: "border-teal-4 text-teal-4",
  },
  medium: {
    text: "text-violet-5",
    tint: "bg-violet-5/35",
    outline: "border-violet-5 text-violet-5",
  },
  hard: {
    text: "text-orange-6",
    tint: "bg-orange-6/30",
    outline: "border-orange-6 text-orange-6",
  },
} as const;

/** Exploration: three looks for the level label, side by side. */
export function LevelLabel({ level, className }: LevelLabelProps) {
  const tone = TONES[level];
  const name = (
    <>
      <span className="sr-only">Level: </span>
      {LEVEL_NAMES[level]}
    </>
  );

  return (
    <div className={clsx("flex items-end gap-fl-2", className)}>
      <div className="grid justify-items-center gap-1">
        <p className={clsx("text-3 font-semibold leading-loose", tone.text)}>
          {name}
        </p>
        <span className="text-00 text-text-2">A</span>
      </div>
      <div className="grid justify-items-center gap-1">
        <p
          className={clsx(
            "rounded-round px-2 py-0.5 text-2 text-text-1",
            tone.tint,
          )}
        >
          {name}
        </p>
        <span className="text-00 text-text-2">B</span>
      </div>
      <div className="grid justify-items-center gap-1">
        <p
          className={clsx(
            "rounded-round border border-solid bg-transparent px-2 py-0.5 text-2",
            tone.outline,
          )}
        >
          {name}
        </p>
        <span className="text-00 text-text-2">C</span>
      </div>
    </div>
  );
}
