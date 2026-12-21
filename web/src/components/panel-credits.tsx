import { clsx } from "clsx/lite";

import { Icon } from "@/components/icon.tsx";
import { GithubLogo } from "@/components/icons/github-logo.ts";
import { LinkedinLogo } from "@/components/icons/linkedin-logo.ts";

type PanelCreditsProps = { className?: string };

/**
 * The credit, GitHub and LinkedIn, on every `Panel`.
 * Mobile: one row at the foot. Desktop: the row dissolves into the panel's grid.
 */
export function PanelCredits({ className }: PanelCreditsProps) {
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

        <div className="flex gap-2 lg:flex-col text-2">
          <a
            href="https://github.com/kasperstorgaard/ricochet"
            className="flex gap-1 text-text-2"
          >
            <Icon icon={GithubLogo} />
            GitHub
          </a>
          <a
            href="https://www.linkedin.com/in/kasper-storgaard-t-lead"
            className="flex gap-1 text-text-2"
          >
            <Icon icon={LinkedinLogo} />
            LinkedIn
          </a>
        </div>
      </footer>
    </div>
  );
}
