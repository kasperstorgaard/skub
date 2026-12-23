import { getPuzzleDate } from "@/game/date.ts";
import type { SlotRange } from "@/game/date.ts";

const letters = "MTWTFSS";

/** One formatter for every link's accessible name. */
const nameFormat = new Intl.DateTimeFormat("en", {
  timeZone: "UTC",
  weekday: "long",
  month: "long",
  day: "numeric",
});

type DayStripProps = {
  bounds: SlotRange;
  /** The day to start centred on. */
  current: number;
  /** Today's slot, marked in the brand colour. */
  today: number;
  /** Puzzle numbers the player has a score on. */
  solved: number[];
};

/** Three days' width of nothing, so the first and last days can centre too. */
const spacer = [0, 1, 2];

/**
 * Every archive day in a row that snaps per day, seven in view. Plain links,
 * so it works without JS; the island moves `aria-current` and the scroll as
 * the cards do, and nothing here re-renders.
 */
export function DayStrip({ bounds, current, today, solved }: DayStripProps) {
  const numbers = Array.from(
    { length: bounds.to - bounds.from + 1 },
    (_, index) => bounds.from + index,
  );
  const solvedSet = new Set(solved);

  return (
    <nav
      id="archive-days-strip"
      aria-label="Days"
      className={[
        "relative grid grid-flow-col auto-cols-[calc(100%/7)] text-center overflow-x-auto overscroll-x-contain snap-x snap-mandatory no-scrollbar lg:hidden",
        // Every day link
        "[&_a]:snap-center [&_a]:flex [&_a]:flex-col [&_a]:items-center [&_a]:gap-1 [&_a]:no-underline [&_a]:text-text-1",
        "[&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-brand [&_a:focus-visible]:rounded-1",
        "[&_[data-letter]]:text-2 [&_[data-letter]]:text-text-2",
        "[&_[data-day]]:flex [&_[data-day]]:items-center [&_[data-day]]:justify-center [&_[data-day]]:size-9 [&_[data-day]]:rounded-round [&_[data-day]]:text-3 [&_[data-day]]:leading-none",
        "[&_[data-dot]]:size-1 [&_[data-dot]]:rounded-round [&_a[data-solved]_[data-dot]]:bg-text-2",
        // The centred day's ring; today stays pink inside it
        "[&_a[aria-current=date]_[data-day]]:outline-2 [&_a[aria-current=date]_[data-day]]:outline-link [&_a[aria-current=date]_[data-day]]:-outline-offset-2",
        "[&_a[aria-current=date]:not([data-today])_[data-day]]:text-link [&_a[data-today]_[data-day]]:text-brand",
      ].join(" ")}
    >
      {spacer.map((key) => (
        <span key={key} aria-hidden="true" />
      ))}
      {numbers.map((number) => (
        <Day
          key={number}
          number={number}
          isCurrent={number === current}
          isToday={number === today}
          isSolved={solvedSet.has(number)}
        />
      ))}
      {spacer.map((key) => (
        <span key={key} aria-hidden="true" />
      ))}
    </nav>
  );
}

type DayProps = {
  number: number;
  isCurrent: boolean;
  isToday: boolean;
  isSolved: boolean;
};

function Day({ number, isCurrent, isToday, isSolved }: DayProps) {
  const date = getPuzzleDate(number);
  const iso = date.toString();
  const name = nameFormat.format(Date.UTC(date.year, date.month - 1, date.day));

  return (
    <a
      id={`strip-${iso}`}
      href={`?date=${iso}#${iso}`}
      data-number={number}
      aria-label={[name, isToday && "today", isSolved && "solved"]
        .filter(Boolean)
        .join(", ")}
      data-today={isToday ? "" : undefined}
      data-solved={isSolved ? "" : undefined}
      aria-current={isCurrent ? "date" : undefined}
      className={isCurrent ? "[scroll-initial-target:nearest]" : undefined}
    >
      <span data-letter aria-hidden="true">
        {letters[date.dayOfWeek - 1]}
      </span>
      <span data-day>{date.day}</span>
      {/* A dot's height either way, so the days line up */}
      <span data-dot aria-hidden="true" />
    </a>
  );
}
