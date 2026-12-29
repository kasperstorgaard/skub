import { clsx } from "clsx/lite";
import { useId } from "preact/hooks";

import { Icon } from "@/components/icon.tsx";
import { Path } from "@/components/icons/path.ts";
import { STAR_PATH } from "@/components/star-path.ts";
import type { ScoreKind } from "@/game/score.ts";

const STAR_ORDER: ScoreKind[] = ["solve", "flash", "perfect"];

const LABELS: Record<ScoreKind, string> = {
  solve: "Solved",
  perfect: "Perfect",
  first: "Pathfinder: first to find this path",
  flash: "Solved from the Flash start",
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
  const id = useId();
  if (kinds.length === 0) return null;
  // Flash stands in for solve, so it takes the solve star's place.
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
      {kinds.includes("first") && <Icon icon={Path} className="text-ui-3" />}
      {/* Right to left in the DOM, laid out reversed, so the left star is on top. */}
      <span className="inline-flex flex-row-reverse justify-end items-center">
        {stars.toReversed().map((kind, i) => (
          <Star key={kind} kind={kind} id={id} index={draw ? i : undefined} />
        ))}
      </span>
    </span>
  );
}

function Star({
  kind,
  id,
  index,
}: {
  kind: ScoreKind;
  id: string;
  index?: number;
}) {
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
      <StarPath kind={kind} id={id} index={index} />
    </svg>
  );
}

function StarPath({
  kind,
  id,
  index,
}: {
  kind: ScoreKind;
  id: string;
  index?: number;
}) {
  const props = {
    d: STAR_PATH,
    stroke: "currentColor",
    "stroke-width": STROKE,
    "stroke-linecap": "round" as const,
    pathLength: 1,
    // Index from the right drives the stagger in CSS.
    "data-star-draw": index === undefined ? undefined : "",
    style: index === undefined ? undefined : { "--i": index },
  };

  if (kind !== "flash") return <path {...props} fill="none" />;

  return (
    <>
      <PearlGradients id={id} />
      <path {...props} fill="none" stroke={`url(#${id}-pearl)`} />
      <path {...props} fill="none" stroke={`url(#${id}-sheen)`} />
    </>
  );
}

/**
 * `--pearl` as SVG gradients, which a stroke can take: brand and link at
 * 115deg, under a soft highlight top left. Placed on the star's box.
 */
function PearlGradients({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient
        id={`${id}-pearl`}
        gradientUnits="userSpaceOnUse"
        x1="38"
        y1="86"
        x2="218"
        y2="166"
      >
        <stop offset="0" style={{ stopColor: "var(--color-brand)" }} />
        <stop offset="0.45" style={{ stopColor: "var(--color-link)" }} />
        <stop offset="0.75" style={{ stopColor: "var(--color-brand)" }} />
        <stop offset="1" style={{ stopColor: "var(--color-link)" }} />
      </linearGradient>
      <radialGradient
        id={`${id}-sheen`}
        gradientUnits="userSpaceOnUse"
        cx="78"
        cy="51"
        r="125"
      >
        <stop offset="0" stop-color="white" stop-opacity="0.5" />
        <stop offset="0.55" stop-color="white" stop-opacity="0" />
      </radialGradient>
    </defs>
  );
}
