import { Cta } from "@/components/cta.tsx";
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
    <Cta kind="secondary" className={className}>
      <p className="min-w-[16ch] text-center leading-snug">How was it?</p>

      <a
        href={getFeedbackHref(href, "ask", "nudge")}
        className="btn"
        data-variant="quiet"
      >
        <Icon icon={ChatCircleDots} /> Rate it
      </a>
    </Cta>
  );
}
