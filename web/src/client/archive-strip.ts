/// <reference lib="dom" />

import { getPuzzleDate, type SlotRange } from "@/game/date.ts";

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
 * through `progress`, so there is no animation to restart or fight; a hand flick of the strip, once it rests, moves the row to the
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
    const { firstLeft, pitch, width } = measureStrip(strip);
    const index = Math.floor(
      (strip.scrollLeft + width / 2 - firstLeft) / pitch,
    );
    const number = Math.min(bounds.to, bounds.from + index);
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

/**
 * Where the days really are: the browser snaps column widths to 1/64 px, so
 * a width divided by seven drifts several px over a few hundred days.
 */
function measureStrip(strip: HTMLElement) {
  const links = strip.querySelectorAll("a");
  const first = links[0].getBoundingClientRect();
  const last = links[links.length - 1].getBoundingClientRect();
  const origin = strip.getBoundingClientRect().left - strip.scrollLeft;
  return {
    firstLeft: first.left - origin,
    pitch: (last.left - first.left) / (links.length - 1),
    width: strip.clientWidth,
  };
}

/** Puts the strip under the row's centre: one write a frame. */
function attachDriver(strip: HTMLElement, bounds: SlotRange) {
  let metrics: ReturnType<typeof measureStrip> | null = null;
  const onResize = () => (metrics = null);
  addEventListener("resize", onResize);

  function progress(slot: number) {
    metrics ??= measureStrip(strip);
    const { firstLeft, pitch, width } = metrics;
    strip.scrollLeft =
      firstLeft + (slot - bounds.from) * pitch + pitch / 2 - width / 2;
  }

  function detach() {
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
