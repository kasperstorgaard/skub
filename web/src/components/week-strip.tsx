import { clsx } from "clsx/lite";

import { getWeekDays } from "@/game/date.ts";
import type { SlotRange } from "@/game/date.ts";

type WeekStripProps = {
  /** The centred day, `YYYY-MM-DD`. */
  date: string;
  bounds: SlotRange;
  /** Puzzle numbers the player has a score on. */
  solved: number[];
  /** Centres a day's card; without it each day is a plain link. */
  onSelect?: (event: MouseEvent, number: number) => void;
};

const letters = ["M", "T", "W", "T", "F", "S", "S"];

/** The centred day's week, Monday first; days outside the schedule aren't links. */
export function WeekStrip({ date, bounds, solved, onSelect }: WeekStripProps) {
  const days = getWeekDays(Temporal.PlainDate.from(date), bounds);

  return (
    <nav aria-label="Week" className="grid grid-cols-7 text-center">
      {days.map((day, index) => (
        <Day
          key={day.number}
          day={day}
          letter={letters[index]}
          isCentre={day.date.toString() === date}
          isSolved={solved.includes(day.number)}
          onSelect={onSelect}
        />
      ))}
    </nav>
  );
}

type DayProps = {
  day: ReturnType<typeof getWeekDays>[number];
  letter: string;
  isCentre: boolean;
  isSolved: boolean;
  onSelect: WeekStripProps["onSelect"];
};

function Day({ day, letter, isCentre, isSolved, onSelect }: DayProps) {
  const iso = day.date.toString();
  const cell = "flex flex-col items-center gap-1 no-underline";
  const body = (
    <>
      <span className="text-2 text-text-2" aria-hidden="true">
        {letter}
      </span>
      <span
        className={clsx(
          "flex items-center justify-center size-9 rounded-round text-3 leading-none",
          isCentre && "text-link outline-2 outline-link -outline-offset-2",
        )}
      >
        {day.date.day}
      </span>
      {/* A dot's height either way, so the days line up */}
      <span
        className={clsx("size-1 rounded-round", isSolved && "bg-text-2")}
        aria-hidden="true"
      />
    </>
  );

  if (!day.inBounds) {
    return <span className={clsx(cell, "text-text-2 opacity-50")}>{body}</span>;
  }

  const name = day.date.toLocaleString("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <a
      href={`?date=${iso}#${iso}`}
      aria-label={isSolved ? `${name}, solved` : name}
      aria-current={isCentre ? "date" : undefined}
      className={clsx(cell, "text-text-1")}
      onClick={(event) => onSelect?.(event, day.number)}
    >
      {body}
    </a>
  );
}
