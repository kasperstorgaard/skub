import { clsx } from "clsx/lite";

import type { UserScore } from "@/game/score.ts";
import type { UserStats } from "@/game/streak.ts";
import { formatNumber } from "@/lib/format.ts";

// A Flash solve counts as solved here, no kind of its own.
const STAR_LABELS = {
  solve: "Solved",
  perfect: "Perfect",
  first: "Pioneer",
} as const;
const STAT_KINDS = ["solve", "perfect", "first"] as const;

type Props = {
  stats: Pick<UserStats, "currentStreak">;
  userScore: UserScore;
  className?: string;
};

/** The streak and the stars earned, each a number over its label. */
export function StatsSummary({ stats, userScore, className }: Props) {
  const counts = { ...userScore, solve: userScore.solve + userScore.flash };
  const stars = STAT_KINDS.filter((kind) => counts[kind] > 0);

  return (
    <div
      className={clsx(
        "flex flex-wrap gap-x-fl-4 gap-y-fl-2 items-end text-2 text-text-2",
        className,
      )}
    >
      <dl role="group" aria-label="Streak" className="flex flex-col m-0">
        <dd className="m-0 text-4 font-semibold leading-flat tracking-wide text-brand">
          {stats.currentStreak}
        </dd>
        <dt className="text-2 text-text-2">Streak</dt>
      </dl>

      {stars.length > 0 && (
        <dl className="flex gap-fl-2 m-0 items-end">
          {stars.map((kind) => (
            <div key={kind} className="flex flex-col">
              <dd className="m-0 text-4 font-semibold tracking-wide leading-flat text-text-1">
                {formatNumber(counts[kind])}
              </dd>
              <dt className="text-2 text-text-2">{STAR_LABELS[kind]}</dt>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
