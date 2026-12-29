import { clsx } from "clsx/lite";

import { Icon } from "@/components/icon.tsx";
import { Path } from "@/components/icons/path.ts";
import { STAR_PATH } from "@/components/star-path.ts";
import type { ScoreKind } from "@/game/score.ts";

const STAR_ORDER: ScoreKind[] = ["solve", "perfect"];

const LABELS: Record<ScoreKind, string> = {
  solve: "Solved",
  perfect: "Perfect",
  first: "Pathfinder: first to find this path",
};

// A touch slimmer than Phosphor's regular, and the gap the knock-out cuts.
const STROKE = 14;
const KNOCKOUT = 64;

type StarsProps = {
  /** Earned kinds. Nothing earned renders nothing. */
  kinds: ScoreKind[];
  className?: string;
  /** Draws the stars in, rightmost first (celebration only). */
  draw?: boolean;
};

/**
 * The pioneer mark, then earned stars in the theme's puck colour, stacked with
 * an overlap, each over the one to its right. Drawn right to left, so each star after the rightmost
 * cuts a gap out of the one behind in `--star-knockout`, which the container
 * sets to its own background; the page surface otherwise.
 */
export function Stars({ kinds, className, draw }: StarsProps) {
  if (kinds.length === 0) return null;
  const stars = kinds
    .filter((kind) => kind !== "first")
    .toSorted((a, b) => STAR_ORDER.indexOf(a) - STAR_ORDER.indexOf(b));
  const label = [...stars, ...kinds.filter((kind) => kind === "first")]
    .map((kind) => LABELS[kind])
    .join(", ");

  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={clsx(
        "inline-flex items-center gap-[0.25em] text-ui-2",
        className,
      )}
    >
      {/* Pioneer is its own mark, never one of the stars. */}
      {kinds.includes("first") && <Icon icon={Path} className="text-ui-1" />}
      {/* Right to left in the DOM, laid out reversed, so the left star is on top. */}
      <span className="inline-flex flex-row-reverse justify-end items-center">
        {stars.toReversed().map((kind, i) => (
          <Star key={kind} index={draw ? i : undefined} />
        ))}
      </span>
    </span>
  );
}

function Star({ index }: { index?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="1em"
      height="1em"
      viewBox="0 0 256 256"
      aria-hidden="true"
      className="overflow-visible not-first:-mr-[0.3em]"
      stroke-linejoin="round"
    >
      {/* Every star carries the ring, the rightmost too: where the
          background isn't quite --star-knockout, it shows, and so must
          show on all of them alike. */}
      <path
        d={STAR_PATH}
        fill="var(--star-knockout, var(--color-surface-1))"
        stroke="var(--star-knockout, var(--color-surface-1))"
        stroke-width={STROKE + KNOCKOUT}
      />
      <StarPath index={index} />
    </svg>
  );
}

function StarPath({ index }: { index?: number }) {
  return (
    <path
      d={STAR_PATH}
      fill="none"
      stroke="currentColor"
      stroke-width={STROKE}
      stroke-linecap="round"
      pathLength={1}
      // Index from the right drives the stagger in CSS.
      data-star-draw={index === undefined ? undefined : ""}
      style={index === undefined ? undefined : { "--i": index }}
    />
  );
}
