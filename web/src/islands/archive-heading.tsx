// oxlint-disable max-lines-per-function -- ported from deno/ as is
import { useSignal } from "@preact/signals";
import { render } from "preact";
import { useEffect, useRef } from "preact/hooks";

import { attachArchiveScroller } from "@/client/archive-scroller.ts";
import { Icon } from "@/components/icon.tsx";
import { CaretLeft } from "@/components/icons/caret-left.ts";
import { CaretRight } from "@/components/icons/caret-right.ts";
import { Thumbnail } from "@/components/thumbnail.tsx";
import type { ArchiveMonth } from "@/game/archive.ts";
import { getPuzzleDate, type SlotRange } from "@/game/date.ts";

/** Empty columns each end of the strip, so the first and last days can centre. */
const SPACERS = 3;

type ArchiveHeadingDay = {
  date: string;
  month: string;
  year: number;
};

type Props = {
  bounds: SlotRange;
  current: number;
  /** The centred day, until the row scrolls. */
  day: ArchiveHeadingDay;
  months: ArchiveMonth[];
};

/**
 * The page's title: the centred day's month with its year leading in, over
 * the month links. On mobile it also drives the row below and the day strip
 * under it, by id: their DOM stays the server's until the strip is redrawn.
 */
export function ArchiveHeading({
  bounds,
  current,
  day: initial,
  months,
}: Props) {
  const day = useSignal(initial);
  const scroller = useRef<ReturnType<typeof attachArchiveScroller>>();

  useEffect(() => {
    // Desktop keeps the calendar
    if (matchMedia("(min-width: 64rem)").matches) return;
    const row = document.getElementById("archive-row");
    if (!row) return;

    scroller.current = attachArchiveScroller({
      row,
      bounds,
      current,
      onCentre: (card) => {
        if (card.id === day.value.date) return;
        followInStrip(card.id);
        day.value = {
          date: card.id,
          month: card.dataset.month ?? "",
          year: Number(card.dataset.year),
        };
      },
      draw: (box, board) =>
        render(<Thumbnail board={board} className="size-full" />, box),
    });

    const strip = document.getElementById("archive-days-strip");
    function onStripClick(event: MouseEvent) {
      const link =
        event.target instanceof Element ? event.target.closest("a") : null;
      if (!link) return;
      event.preventDefault();
      scroller.current?.goTo(Number(link.dataset.number));
    }

    // A hand flick, once it rests, centres the middle day's card. The row's
    // own moves leave the strip on the centred day, so they stop here.
    function onStripRest() {
      if (!strip) return;
      const slot = Math.floor(
        (strip.scrollLeft + strip.clientWidth / 2) / (strip.clientWidth / 7),
      );
      const number = bounds.from + slot - SPACERS;
      if (number < bounds.from || number > bounds.to) return;
      if (getPuzzleDate(number).toString() === day.value.date) return;
      scroller.current?.goTo(number);
    }
    let settle: ReturnType<typeof setTimeout> | undefined;
    function onStripScroll() {
      clearTimeout(settle);
      settle = setTimeout(onStripRest, 150);
    }
    const hasScrollEnd = strip ? supportsScrollEnd(strip) : false;

    // The browser places the strip from `scroll-initial-target` only sometimes
    followInStrip(day.value.date, "instant");
    strip?.addEventListener("click", onStripClick);
    if (hasScrollEnd) strip?.addEventListener("scrollend", onStripRest);
    else strip?.addEventListener("scroll", onStripScroll, { passive: true });
    return () => {
      scroller.current?.detach();
      clearTimeout(settle);
      strip?.removeEventListener("click", onStripClick);
      strip?.removeEventListener("scrollend", onStripRest);
      strip?.removeEventListener("scroll", onStripScroll);
    };
  }, []);

  const index = months.findIndex(
    ({ key }) => key === day.value.date.slice(0, 7),
  );

  function onMonthClick(event: MouseEvent, month: ArchiveMonth) {
    if (!scroller.current) return;
    event.preventDefault();
    scroller.current.goTo(month.number);
  }

  return (
    <div className="grid gap-fl-3">
      {/* The date is the page's title; the year leads in */}
      <hgroup className="flex flex-col">
        <p className="text-3 tabular-nums text-text-2">{day.value.year}</p>
        <h1 className="text-brand text-8 lg:text-7 leading-flat">
          {day.value.month}
        </h1>
      </hgroup>

      {/* On mobile with JS the row is flicked through instead */}
      <nav
        aria-label="Months"
        className="flex justify-between gap-fl-2 js:max-lg:hidden"
      >
        <MonthLink
          month={months[index - 1]}
          direction="previous"
          onClick={onMonthClick}
        />
        <MonthLink
          month={months[index + 1]}
          direction="next"
          onClick={onMonthClick}
        />
      </nav>
    </div>
  );
}

type MonthLinkProps = {
  month?: ArchiveMonth;
  direction: "previous" | "next";
  onClick: (event: MouseEvent, month: ArchiveMonth) => void;
};

function MonthLink({ month, direction, onClick }: MonthLinkProps) {
  // Keeps the next month on the right when there's no previous one
  if (!month) return <span />;

  const isPrevious = direction === "previous";

  return (
    <a
      href={`?date=${month.date}#${month.date}`}
      aria-label={`${isPrevious ? "Previous" : "Next"} month, ${month.name}`}
      className="btn"
      data-variant="quiet"
      onClick={(event) => onClick(event, month)}
    >
      {isPrevious && <Icon icon={CaretLeft} />}
      {month.name}
      {!isPrevious && <Icon icon={CaretRight} />}
    </a>
  );
}

/** Moves the strip's ring and scroll to a day: one-way, the strip never drives the row. */
function followInStrip(date: string, behavior: ScrollBehavior = "smooth") {
  const strip = document.getElementById("archive-days-strip");
  const link = document.getElementById(`strip-${date}`);
  if (!strip || !link) return;
  strip.querySelector("[aria-current]")?.removeAttribute("aria-current");
  link.setAttribute("aria-current", "date");
  strip.scrollTo({
    left: link.offsetLeft + link.offsetWidth / 2 - strip.clientWidth / 2,
    behavior,
  });
}

function supportsScrollEnd(element: Element): boolean {
  return "onscrollend" in element;
}
