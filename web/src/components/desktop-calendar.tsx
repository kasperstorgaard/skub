// oxlint-disable max-lines-per-function -- ported from deno/ as is
import { clsx } from "clsx/lite";

import { Stars } from "@/components/stars.tsx";
import { getDayHref } from "@/game/archive.ts";
import { getPuzzleNumber } from "@/game/date.ts";
import type { Region } from "@/game/region.ts";
import { emptyScore, isScored, type ScoreProgress } from "@/game/score.ts";
import type { PuzzleManifestEntry } from "@/game/types.ts";

type DesktopCalendarProps = {
  /** The page's URL, so a day link keeps its other params. */
  href: string;
  selectedDate: Temporal.PlainDate;
  bestMoves: Record<string, number>;
  score: ScoreProgress;
  /** The viewer's, for their pioneer marks. */
  region?: Region;
  today: Temporal.PlainDate;
  entries: PuzzleManifestEntry[];
};

/** The selected date's month: a link per day that has a puzzle. */
export function DesktopCalendar({
  href,
  selectedDate,
  bestMoves,
  score,
  region,
  today,
  entries,
}: DesktopCalendarProps) {
  const firstOfMonth = selectedDate.with({ day: 1 });
  const firstNumber = getPuzzleNumber(firstOfMonth);

  return (
    <div className="grid grid-cols-7 auto-rows-[4.5rem] text-center lg:gap-1">
      {Array.from({ length: selectedDate.daysInMonth }).map((_, idx) => {
        const day = idx + 1;
        // The schedule's slot, not the day of the year, so it holds past 2026
        const number = firstNumber + idx;
        const entry = entries.find((item) => item.number === number);

        if (!entry) {
          return (
            <div
              key={number}
              className={clsx(
                "flex flex-col items-center justify-center rounded-1",
                "border-1 border-surface-2 text-3 text-text-2 leading-none",
                "slashed cursor-not-allowed",
              )}
            >
              <span className="flex items-center justify-center w-7 h-7 rounded-round font-medium leading-none">
                {day}
              </span>
              {/* The stars' row, so numbers line up with solved days */}
              <span className="h-[1em] text-2" aria-hidden="true" />
            </div>
          );
        }

        const isActive = selectedDate.day === day;
        const bestForDay = bestMoves[entry.slug];
        // Kinds come stored per puzzle, not worked out from the moves.
        const entryScore = score[entry.slug] ?? emptyScore;
        const isSolved = bestForDay !== undefined || isScored(entryScore);
        const label =
          bestForDay !== undefined
            ? `${entry.name}, solved in ${bestForDay} moves${entryScore.stars > 0 ? `, ${entryScore.stars} ${entryScore.stars === 1 ? "star" : "stars"}` : ""}`
            : isSolved
              ? `${entry.name}, solved`
              : `${entry.name}, unsolved`;

        return (
          <a
            key={day}
            href={getDayHref(href, firstOfMonth.with({ day }))}
            aria-label={label}
            aria-current={isActive || undefined}
            className={clsx(
              "flex flex-col items-center justify-center",
              "no-underline text-3 leading-none text-text-1 border-1 border-surface-2 transition-colors",
              "lg:rounded-1",
              // The stars cut their gaps in the cell's own background.
              "hover:bg-surface-2 hover:border-link hover:[--star-knockout:var(--color-surface-2)]",
              isActive && "outline-link outline-2 -outline-offset-2",
            )}
          >
            <span
              className={clsx(
                "flex items-center justify-center w-7 h-7 rounded-round font-medium leading-none",
                selectedDate.month === today.month &&
                  selectedDate.year === today.year &&
                  today.day === day &&
                  "text-link",
              )}
            >
              {day}
            </span>
            {/* A row of stars' height either way, so the grid doesn't jump */}
            <span className="flex h-[1em] text-2" aria-hidden="true">
              <Stars score={entryScore} region={region} />
            </span>
          </a>
        );
      })}
    </div>
  );
}
