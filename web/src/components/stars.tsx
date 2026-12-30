import { clsx } from "clsx/lite";

import { Icon } from "@/components/icon.tsx";
import { Path } from "@/components/icons/path.ts";
import { STAR_PATH } from "@/components/star-path.ts";
import { isScored, type Score } from "@/game/score.ts";

const STAR_LABELS = ["1 star", "2 stars", "3 stars"];
const FIRST_LABEL = "Pathfinder: first to find this path";

// A touch slimmer than Phosphor's regular, and the gap the knock-out cuts.
const STROKE = 14;
const KNOCKOUT = 64;

type StarsProps = {
  /** Nothing earned renders nothing. */
  score: Score;
  className?: string;
  /** The pioneer mark right of the stars (solutions list only). */
  markLast?: boolean;
  /** Draws the stars in, rightmost first (celebration only). */
  draw?: boolean;
};

/**
 * The pioneer mark (before the stars, or after with `markLast`) and the earned
 * stars in the theme's puck colour, stacked with an overlap, each over the one
 * to its right. Drawn right to left, so each star after the rightmost cuts a gap
 * out of the one behind in `--star-knockout`, which the container sets to its
 * own background; the page surface otherwise.
 */
export function Stars({ score, className, markLast, draw }: StarsProps) {
  if (!isScored(score)) return null;
  const count = Math.min(score.stars, 3);
  const label = [
    ...(count > 0 ? [STAR_LABELS[count - 1]] : []),
    ...(score.pioneer ? [FIRST_LABEL] : []),
  ].join(", ");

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
      {score.pioneer && (
        <Icon
          icon={Path}
          className={clsx("text-ui-1", markLast && "order-last")}
        />
      )}
      {/* Right to left in the DOM, laid out reversed, so the left star is on top. */}
      <span className="inline-flex flex-row-reverse justify-end items-center">
        {Array.from({ length: count }, (_, i) => (
          <Star key={i} index={draw ? i : undefined} />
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
