import { clsx } from "clsx/lite";

import { ArchiveCard } from "@/components/archive-card.tsx";
import { getMonthName } from "@/game/archive.ts";
import { getPuzzleDate, type SlotRange } from "@/game/date.ts";
import type { ArchiveDay } from "@/game/loader.ts";
import type { Region } from "@/game/region.ts";
import type { ScoreProgress } from "@/game/score.ts";

type ArchiveDaysProps = {
  days: ArchiveDay[];
  score: ScoreProgress;
  /** The viewer's, for their pioneer marks. */
  region?: Region;
  /** The day to land on: centred without JS where the browser can. */
  current: number;
  /** Days whose thumbnails the server draws; the rest wait for the script. */
  drawn: SlotRange;
};

/**
 * One grid item per day. Every day is in the row from the first paint, so its
 * scroll width never changes; only the thumbnails outside `drawn` are filled
 * in later, into boxes of fixed size.
 */
export function ArchiveDays({
  days,
  score,
  region,
  current,
  drawn,
}: ArchiveDaysProps) {
  return (
    <>
      {days.map(({ number, puzzle }) => {
        const date = getPuzzleDate(number);

        return (
          <li
            key={number}
            id={date.toString()}
            data-number={number}
            data-month={getMonthName(date)}
            data-year={date.year}
            className={clsx(
              "snap-center min-w-0 list-none pl-0",
              // Purple frames only on the centred card; all of them without JS
              "[--frame:var(--color-link)] js:[--frame:var(--color-surface-3)]",
              "data-centred:[--frame:var(--color-link)]",
              "[&_.archive-card-thumb]:border-(--frame)",
              number === current && "[scroll-initial-target:nearest]",
            )}
          >
            {/* Off-screen cards skip rendering. Their height is kept under a
                real card's, so the drawn cards in view set the row's height */}
            <div className="[content-visibility:auto] [contain-intrinsic-size:auto_var(--col)_auto_var(--col)]">
              <ArchiveCard
                puzzle={puzzle}
                score={score[puzzle.slug]}
                region={region}
                size="lg"
                deferThumbnail={number < drawn.from || number > drawn.to}
              />
            </div>
          </li>
        );
      })}
    </>
  );
}
