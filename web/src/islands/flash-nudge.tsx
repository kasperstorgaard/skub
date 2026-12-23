import type { Signal } from "@preact/signals";
import { useEffect, useRef, useState } from "preact/hooks";

import { Cta } from "@/components/cta.tsx";
import { Icon } from "@/components/icon.tsx";
import { LightningFill } from "@/components/icons/lightning-fill.ts";
import { isStuck } from "@/game/flash.ts";
import { decodeStateOrEmpty, getFlashDialogHref } from "@/game/url.ts";

type FlashNudgeProps = {
  href: Signal<string>;
  minMoves: number;
  /** The Flash switch's state; none when the puzzle has no Flash. */
  flash?: { isOn: boolean; isExplained: boolean };
};

/**
 * Offers Flash once a player looks stuck. Counts moves and times back (undo,
 * starting over) as the URL changes, so it only shows with JS; the toolbar is
 * the way in without it.
 */
export function FlashNudge({ href, minMoves, flash }: FlashNudgeProps) {
  const play = useRef({ moves: 0, reversals: 0, cursor: 0 });
  const [isShown, setIsShown] = useState(false);

  useEffect(() => {
    const state = decodeStateOrEmpty(href.value);
    const cursor = state.cursor ?? state.moves.length;
    const previous = play.current.cursor;

    if (cursor > previous) play.current.moves += cursor - previous;
    if (cursor < previous) play.current.reversals += 1;
    play.current.cursor = cursor;

    if (isStuck(play.current, minMoves)) setIsShown(true);
  }, [href.value]);

  if (!isShown || !flash || flash.isOn || flash.isExplained) return null;

  return (
    <Cta kind="secondary" className="animate-fade-in">
      <p className="min-w-[16ch] text-center leading-snug">
        In a rush, or stuck?
      </p>

      <a
        href={getFlashDialogHref(href.value)}
        className="btn"
        data-variant="quiet"
      >
        <Icon icon={LightningFill} />
        Try Flash mode
      </a>
    </Cta>
  );
}
