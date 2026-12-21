import { clsx } from "clsx/lite";

import { Icon } from "@/components/icon.tsx";
import { ChatCircleDots } from "@/components/icons/chat-circle-dots.ts";
import { getFeedbackHref } from "@/game/actions/feedback.ts";

type Props = {
  /** The page the rating dialog opens over. */
  href: string;
  className?: string;
};

/** Asks a player who solved the puzzle, and hasn't rated it, how it was. */
export function RateNudge({ href, className }: Props) {
  return (
    <aside
      className={clsx(
        "flex flex-col place-content-center gap-2 p-2 px-3",
        "text-text-2 text-pretty",
        className,
      )}
    >
      <p className="min-w-[16ch] text-center leading-snug">How was it?</p>

      <a href={getFeedbackHref(href, "ask", "nudge")} className="btn">
        <Icon icon={ChatCircleDots} /> Rate it
      </a>
    </aside>
  );
}
