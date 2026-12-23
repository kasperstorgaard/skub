/// <reference lib="dom" />

import { getPuzzleDate, type SlotRange } from "@/game/date.ts";

/** Empty columns each end of the strip, so the first and last days can centre. */
const SPACERS = 3;
/** Days in view at once. */
const VISIBLE = 7;

type Options = {
  strip: HTMLElement;
  bounds: SlotRange;
  /** The day the row is centred on, `YYYY-MM-DD`. */
  centredDate: () => string;
  /** Centres a day's card in the row. */
  goTo: (number: number) => void;
};

/**
 * The strip's own scroll and taps. The row moves the strip through `follow`;
 * a hand flick, once it rests, moves the row to the strip's middle day. The
 * row's own moves leave the strip on the centred day, so they don't echo.
 */
export function attachArchiveStrip({
  strip,
  bounds,
  centredDate,
  goTo,
}: Options) {
  function onClick(event: MouseEvent) {
    const link =
      event.target instanceof Element ? event.target.closest("a") : null;
    if (!link) return;
    event.preventDefault();
    goTo(Number(link.dataset.number));
  }

  function onRest() {
    const slot = Math.floor(
      (strip.scrollLeft + strip.clientWidth / 2) /
        (strip.clientWidth / VISIBLE),
    );
    const number = bounds.from + slot - SPACERS;
    if (number < bounds.from || number > bounds.to) return;
    if (getPuzzleDate(number).toString() === centredDate()) return;
    goTo(number);
  }

  // `scrollend` where it exists, a timer otherwise
  let settle: ReturnType<typeof setTimeout> | undefined;
  function onScroll() {
    clearTimeout(settle);
    settle = setTimeout(onRest, 150);
  }
  const hasScrollEnd = supportsScrollEnd(strip);

  strip.addEventListener("click", onClick);
  if (hasScrollEnd) strip.addEventListener("scrollend", onRest);
  else strip.addEventListener("scroll", onScroll, { passive: true });

  function detach() {
    clearTimeout(settle);
    strip.removeEventListener("click", onClick);
    strip.removeEventListener("scrollend", onRest);
    strip.removeEventListener("scroll", onScroll);
  }

  return {
    detach,
    follow: (date: string, behavior?: ScrollBehavior) =>
      followInStrip(strip, date, behavior),
  };
}

function supportsScrollEnd(element: Element): boolean {
  return "onscrollend" in element;
}

/** Moves the ring and the scroll to a day. */
function followInStrip(
  strip: HTMLElement,
  date: string,
  behavior: ScrollBehavior = "smooth",
) {
  const link = document.getElementById(`strip-${date}`);
  if (!link) return;
  strip.querySelector("[aria-current]")?.removeAttribute("aria-current");
  link.setAttribute("aria-current", "date");
  strip.scrollTo({
    left: link.offsetLeft + link.offsetWidth / 2 - strip.clientWidth / 2,
    behavior,
  });
}
