/// <reference lib="dom" />

import { getPuzzleDate, type SlotRange } from "@/game/date.ts";

/** Empty columns before the first day, so it can centre too. */
const SPACERS = 3;
/** Days in view at once. */
const VISIBLE = 7;
/** How long the row must be still before the strip snaps again. */
const IDLE = 120;

type Options = {
  strip: HTMLElement;
  bounds: SlotRange;
  /** The day the row is centred on, `YYYY-MM-DD`. */
  centredDate: () => string;
  /** Centres a day's card in the row. */
  goTo: (number: number) => void;
};

/**
 * The strip's own scroll and taps. The row drives the strip every frame
 * through `progress`, with snapping off, so there is no animation to restart
 * or fight; a hand flick of the strip, once it rests, moves the row to the
 * strip's middle day. Only the user's own scrolls get that far, so the two
 * never echo.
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

  const rest = attachRest({ strip, bounds, centredDate, goTo });
  const driver = attachDriver(strip, bounds);

  strip.addEventListener("click", onClick);

  function detach() {
    rest.detach();
    driver.detach();
    strip.removeEventListener("click", onClick);
  }

  return {
    detach,
    follow: (date: string) => followInStrip(strip, date),
    progress: driver.progress,
  };
}

/** Moves the row to the strip's middle day once the user's own scroll rests. */
function attachRest({ strip, bounds, centredDate, goTo }: Options) {
  // Set by the user's touch or wheel, cleared once the strip rests
  let byUser = false;
  const onUser = () => (byUser = true);

  function onRest() {
    if (!byUser) return;
    byUser = false;
    const slot = Math.floor(
      (strip.scrollLeft + strip.clientWidth / 2) /
        (strip.clientWidth / VISIBLE),
    );
    const number = Math.min(bounds.to, bounds.from + slot - SPACERS);
    if (number < bounds.from) return;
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

  strip.addEventListener("touchstart", onUser, { passive: true });
  strip.addEventListener("wheel", onUser, { passive: true });
  if (hasScrollEnd) strip.addEventListener("scrollend", onRest);
  else strip.addEventListener("scroll", onScroll, { passive: true });

  function detach() {
    clearTimeout(settle);
    strip.removeEventListener("touchstart", onUser);
    strip.removeEventListener("wheel", onUser);
    strip.removeEventListener("scrollend", onRest);
    strip.removeEventListener("scroll", onScroll);
  }

  return { detach };
}

function supportsScrollEnd(element: Element): boolean {
  return "onscrollend" in element;
}

/** Puts the strip under the row's centre: one write a frame, no snapping. */
function attachDriver(strip: HTMLElement, bounds: SlotRange) {
  let width = 0;
  const onResize = () => (width = 0);
  addEventListener("resize", onResize);
  let idle: ReturnType<typeof setTimeout> | undefined;

  function progress(slot: number) {
    width ||= strip.clientWidth;
    strip.dataset.driven = "";
    strip.scrollLeft =
      (SPACERS + slot - bounds.from) * (width / VISIBLE) - width / 2;
    clearTimeout(idle);
    idle = setTimeout(() => delete strip.dataset.driven, IDLE);
  }

  function detach() {
    clearTimeout(idle);
    removeEventListener("resize", onResize);
  }

  return { progress, detach };
}

/** Moves the ring to a day. */
function followInStrip(strip: HTMLElement, date: string) {
  const link = document.getElementById(`strip-${date}`);
  if (!link) return;
  strip.querySelector("[aria-current]")?.removeAttribute("aria-current");
  link.setAttribute("aria-current", "date");
}
