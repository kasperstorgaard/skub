import { clsx } from "clsx/lite";
import type { CSSProperties } from "preact";

import type { UserScore } from "@/game/score.ts";
import {
  type CountUp,
  getCountUps,
  getStatCounts,
  type StatCounts,
} from "@/game/stat-counts.ts";
import type { UserStats } from "@/game/streak.ts";
import { formatNumber } from "@/lib/format.ts";

const STAR_LABELS = {
  solve: "Solved",
  perfect: "Perfect",
  first: "Pathfinder",
} as const;
const STAR_KINDS = ["solve", "perfect", "first"] as const;

type Props = {
  stats: Pick<UserStats, "currentStreak">;
  userScore: UserScore;
  /** The counts last shown here: those that went up since count up. */
  seen?: StatCounts;
  className?: string;
};

/** The streak and the stars earned, each a number over its label. */
export function StatsSummary({ stats, userScore, seen, className }: Props) {
  const counts = getStatCounts(stats, userScore);
  const ups = seen ? getCountUps(counts, seen) : {};
  const stars = STAR_KINDS.filter((kind) => counts[kind] > 0);

  return (
    <div
      className={clsx(
        "flex flex-wrap gap-x-fl-4 gap-y-fl-2 items-end text-2 text-text-2",
        className,
      )}
    >
      <dl role="group" aria-label="Streak" className="flex flex-col m-0">
        <Count value={counts.streak} up={ups.streak} className="text-brand" />
        <dt className="text-2 text-text-2">Streak</dt>
      </dl>

      {stars.length > 0 && (
        <dl className="flex gap-fl-2 m-0 items-end">
          {stars.map((kind) => (
            <div key={kind} className="flex flex-col">
              <Count
                value={counts[kind]}
                up={ups[kind]}
                className="text-text-1"
              />
              <dt className="text-2 text-text-2">{STAR_LABELS[kind]}</dt>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

type CountProps = { value: number; up?: CountUp; className: string };

/** A number; styles.css counts it up from `up.from`. */
function Count({ value, up, className }: CountProps) {
  const style = up && {
    "--from": up.from,
    "--to": value,
    "--delay": `${up.delay}ms`,
    "--duration": `${up.duration}ms`,
  };

  return (
    <dd
      className={clsx(
        "m-0 text-4 font-semibold tracking-wide leading-flat",
        up && "count-up",
        className,
      )}
      style={style as CSSProperties}
    >
      <span>{formatNumber(value)}</span>
    </dd>
  );
}
