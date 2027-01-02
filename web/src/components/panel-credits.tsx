import { clsx } from "clsx/lite";

import { CreditLinks } from "@/components/credit-links.tsx";
import { getFeedbackHref } from "@/game/actions/feedback.ts";

/** Opposite the credits: the builder link, a feedback link over `feedbackFrom`, or nothing. */
export type PanelAsideProps =
  | { aside?: "builder" | "none"; feedbackFrom?: never }
  | { aside: "feedback"; feedbackFrom: string };

/** `linksInStats`: the page shows the links in its stats row below `lg`. */
type PanelCreditsProps = PanelAsideProps & {
  className?: string;
  linksInStats?: boolean;
};

function BuilderLink() {
  return (
    // The builder doesn't open offline
    <p className="print:hidden in-data-offline:hidden m-0 whitespace-nowrap text-right lg:text-left lg:row-start-1">
      Feeling creative? <br />
      <a href="/puzzles/new" className="text-2 text-text-1">
        Build a puzzle
      </a>
    </p>
  );
}

function FeedbackLink({ from }: { from: string }) {
  return (
    <p className="print:hidden m-0 whitespace-nowrap text-right lg:text-left lg:row-start-1">
      Tips or issues? <br />
      <a
        href={getFeedbackHref(from, "ask", "panel")}
        className="text-2 text-text-1"
      >
        Send feedback
      </a>
    </p>
  );
}

/**
 * The credit, GitHub and LinkedIn, and the builder or feedback link, on every
 * `Panel`.
 * Mobile: one row at the foot. Desktop: the row dissolves into the panel's grid.
 */
export function PanelCredits({
  aside = "builder",
  feedbackFrom,
  className,
  linksInStats,
}: PanelCreditsProps) {
  return (
    <div
      className={clsx(
        "print:hidden col-[2/3] flex justify-between gap-fl-2 lg:contents",
        "type-meta text-text-2",
        className,
      )}
    >
      <footer className="print:hidden flex flex-col gap-fl-3 lg:gap-fl-2 lg:row-start-4 lg:self-end">
        <p className="m-0">
          Inspired by <br />
          <a
            href="https://boardgamegeek.com/boardgame/51/ricochet-robots"
            className="text-2 text-text-1"
          >
            Ricochet Robots
          </a>
        </p>

        <CreditLinks
          className={clsx("lg:flex-col", linksInStats && "max-lg:hidden")}
        />
      </footer>

      {aside === "builder" && <BuilderLink />}

      {feedbackFrom && <FeedbackLink from={feedbackFrom} />}
    </div>
  );
}
