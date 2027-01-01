import { clsx } from "clsx/lite";

/** The segmented radio rows of the rating and level dialogs. */
export const SEGMENT_STYLES = {
  // Full width, equal segments, so rows line up as one block
  group: clsx(
    "grid grid-flow-col auto-cols-fr gap-1 p-1 m-0 min-w-0",
    "rounded-round bg-surface-2 border-0",
  ),
  // Overlays, not sr-only: Playwright can't click a clipped 1px radio.
  // Invisible but full size over its segment, so a click lands on it
  radio:
    "absolute inset-0 m-0 opacity-0 cursor-pointer disabled:cursor-not-allowed",
  // A segment lights up once picked, in the tone it is given
  segment: clsx(
    "relative flex items-center justify-center gap-2 py-2 px-2 rounded-round",
    "text-2 whitespace-nowrap cursor-pointer",
    "text-text-2 hover:text-text-1 has-checked:text-text-1",
    "has-focus-visible:outline-2 has-focus-visible:outline-brand",
    // One that can't be picked is only dimmed
    "has-disabled:opacity-40 has-disabled:cursor-not-allowed",
    "has-disabled:hover:text-text-2",
  ),
  // Liked reads teal, not for me a shrugging amber rather than a red "bad";
  // difficulty runs teal, violet, orange. Full class names, so Tailwind finds them.
  tones: {
    good: "has-checked:bg-teal-4/30 [&_svg]:text-teal-4",
    bad: "has-checked:bg-yellow-7/30 [&_svg]:text-yellow-7",
    easy: "has-checked:bg-teal-4/30",
    right: "has-checked:bg-violet-5/35",
    hard: "has-checked:bg-orange-6/30",
  },
} as const;
