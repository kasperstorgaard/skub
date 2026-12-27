import { getPuzzleDate } from "@/game/date.ts";
import type { SlotRange } from "@/game/date.ts";

const letters = "MTWTFSS";

/** One formatter for every day's accessible name. */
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
  /** Today's slot: days after it aren't out yet. */
  today: number;
  /** Puzzle numbers the player has a score on. */
  solved: number[];
};

/** Empty columns before the first day, so it can centre too. */
const spacer = [0, 1, 2];
/** Days shown past the last, so it can centre with days to its right. */
const FUTURE = 3;

/**
 * Every archive day in a free-scrolling row, seven in view, then a few
 * that aren't out yet. Plain links, so it works without JS; the island moves
 * `aria-current` and the scroll as the cards do, and nothing here re-renders.
 */
export function DayStrip({ bounds, current, today, solved }: DayStripProps) {
  const last = Math.max(bounds.to, today) + FUTURE;
  const numbers = Array.from(
    { length: last - bounds.from + 1 },
    (_, index) => bounds.from + index,
  );
  const solvedSet = new Set(solved);

  return (
    <nav
      {...{ id: "archive-days-strip", "data-offline-ok": true }}
      aria-label="Days"
      className={[
        "relative grid grid-flow-col auto-cols-[calc(100%/7)] w-dvw ml-[calc(50%_-_50dvw)] text-center overflow-x-auto overscroll-x-contain no-scrollbar lg:hidden",
        // Full bleed like the row, the outer days fading out
        "[mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]",
        // Off-screen days skip rendering; their size is fixed either way
        "[&>*]:[content-visibility:auto] [&>*]:[contain-intrinsic-size:auto_5rem]",
        // Every day
        "[&>*]:flex [&>*]:flex-col [&>*]:items-center [&>*]:gap-1 [&>*]:no-underline [&>*]:text-text-1",
        "[&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-brand [&_a:focus-visible]:rounded-1",
        "[&_[data-letter]]:text-2 [&_[data-letter]]:text-text-2",
        "[&_[data-day]]:flex [&_[data-day]]:items-center [&_[data-day]]:justify-center [&_[data-day]]:size-[1.8em] [&_[data-day]]:rounded-round [&_[data-day]]:text-4 [&_[data-day]]:leading-none",
        // A dot marks a day that's out and not played
        "[&_[data-dot]]:size-1 [&_[data-dot]]:mt-1 [&_[data-dot]]:rounded-round [&_a[data-unplayed]_[data-dot]]:bg-text-2",
        // A faint line where a month starts
        "[&>[data-month-start]]:relative [&>[data-month-start]]:before:absolute [&>[data-month-start]]:before:inset-y-0 [&>[data-month-start]]:before:left-0 [&>[data-month-start]]:before:w-px [&>[data-month-start]]:before:bg-surface-3",
        // Days not out yet
        "[&_[data-future]]:text-text-2 [&_[data-future]]:opacity-50",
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
          isFuture={number > today}
          isSolved={solvedSet.has(number)}
        />
      ))}
    </nav>
  );
}

type DayProps = {
  number: number;
  isCurrent: boolean;
  isToday: boolean;
  isFuture: boolean;
  isSolved: boolean;
};

function Day({ number, isCurrent, isToday, isFuture, isSolved }: DayProps) {
  const date = getPuzzleDate(number);
  const iso = date.toString();
  const name = nameFormat.format(Date.UTC(date.year, date.month - 1, date.day));
  const letter = (
    <span data-letter aria-hidden="true">
      {letters[date.dayOfWeek - 1]}
    </span>
  );

  const monthStart = date.day === 1 ? "" : undefined;

  if (isFuture) {
    return (
      <span data-future data-month-start={monthStart}>
        {letter}
        <span data-day aria-hidden="true">
          {date.day}
        </span>
        <span className="sr-only">{name}, not out yet</span>
        <span data-dot aria-hidden="true" />
      </span>
    );
  }

  return (
    <a
      id={`strip-${iso}`}
      href={`?date=${iso}#${iso}`}
      data-number={number}
      aria-label={[name, isToday && "today", !isSolved && "not played"]
        .filter(Boolean)
        .join(", ")}
      data-today={isToday ? "" : undefined}
      data-month-start={monthStart}
      data-unplayed={isSolved ? undefined : ""}
      aria-current={isCurrent ? "date" : undefined}
      className={isCurrent ? "[scroll-initial-target:nearest]" : undefined}
    >
      {letter}
      <span data-day>{date.day}</span>
      {/* A dot's height either way, so the days line up */}
      <span data-dot aria-hidden="true" />
    </a>
  );
}
