import { getPuzzleDate, getPuzzleNumber, type SlotRange } from "@/game/date.ts";

/** One month the archive spans. */
export type ArchiveMonth = {
  /** "2026-11" */
  key: string;
  /** "November" */
  name: string;
  /** Its first slot within the archive. */
  number: number;
  date: string;
};

/** "November": the heading's month while a day is centred. */
export function getMonthName(date: Temporal.PlainDate): string {
  return date.toLocaleString("en", { month: "long" });
}

/** Each month the archive spans, from its first slot within the bounds. */
export function getArchiveMonths(bounds: SlotRange): ArchiveMonth[] {
  const first = getPuzzleDate(bounds.from);
  const last = getPuzzleDate(bounds.to);
  const months: ArchiveMonth[] = [];

  for (
    let month = first.with({ day: 1 });
    Temporal.PlainDate.compare(month, last) <= 0;
    month = month.add({ months: 1 })
  ) {
    const date = Temporal.PlainDate.compare(month, first) < 0 ? first : month;
    months.push({
      key: date.toString().slice(0, 7),
      name: getMonthName(date),
      number: getPuzzleNumber(date),
      date: date.toString(),
    });
  }

  return months;
}

/** The archive URL for a day, keeping every other param. */
export function getDayHref(href: string, date: Temporal.PlainDate): string {
  const url = new URL(href);
  url.searchParams.set("date", date.toString());
  return `${url.pathname}${url.search}`;
}
