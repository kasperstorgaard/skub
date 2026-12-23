import { getPuzzleDate } from "@/game/date.ts";
import type { SlotRange } from "@/game/date.ts";

type WeekStripProps = {
  bounds: SlotRange;
  /** The day to start centred on. */
  current: number;
  /** Puzzle numbers the player has a score on. */
  solved: number[];
};

const letters = "MTWTFSS";

/** Three days' width of nothing, so the first and last days can centre too. */
const spacer = [0, 1, 2];

/**
 * Every archive day in a row that snaps per day, seven in view. Plain links,
 * so it works without JS; the island moves `aria-current` and the scroll as
 * the cards do, and nothing here re-renders.
 */
export function WeekStrip({ bounds, current, solved }: WeekStripProps) {
  const numbers = Array.from(
    { length: bounds.to - bounds.from + 1 },
    (_, index) => bounds.from + index,
  );
  const solvedSet = new Set(solved);

  return (
    <nav
      id="archive-week"
      aria-label="Week"
      className="relative grid grid-flow-col auto-cols-[calc(100%/7)] text-center overflow-x-auto overscroll-x-contain snap-x snap-mandatory no-scrollbar lg:hidden"
    >
      {spacer.map((key) => (
        <span key={key} aria-hidden="true" />
      ))}
      {numbers.map((number) => (
        <Day
          key={number}
          number={number}
          isCurrent={number === current}
          isSolved={solvedSet.has(number)}
        />
      ))}
      {spacer.map((key) => (
        <span key={key} aria-hidden="true" />
      ))}
    </nav>
  );
}

type DayProps = { number: number; isCurrent: boolean; isSolved: boolean };

function Day({ number, isCurrent, isSolved }: DayProps) {
  const date = getPuzzleDate(number);
  const iso = date.toString();
  const name = date.toLocaleString("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <a
      id={`week-${iso}`}
      href={`?date=${iso}#${iso}`}
      data-number={number}
      aria-label={isSolved ? `${name}, solved` : name}
      aria-current={isCurrent ? "date" : undefined}
      className={[
        "group snap-center flex flex-col items-center gap-1 no-underline text-text-1",
        isCurrent ? "[scroll-initial-target:nearest]" : "",
      ].join(" ")}
    >
      <span className="text-2 text-text-2" aria-hidden="true">
        {letters[date.dayOfWeek - 1]}
      </span>
      <span className="flex items-center justify-center size-9 rounded-round text-3 leading-none group-aria-[current=date]:text-link group-aria-[current=date]:outline-2 group-aria-[current=date]:outline-link group-aria-[current=date]:-outline-offset-2">
        {date.day}
      </span>
      {/* A dot's height either way, so the days line up */}
      <span
        className={`size-1 rounded-round ${isSolved ? "bg-text-2" : ""}`}
        aria-hidden="true"
      />
    </a>
  );
}
