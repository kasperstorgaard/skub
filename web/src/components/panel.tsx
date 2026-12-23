import { clsx } from "clsx/lite";
import type { ComponentChildren } from "preact";

import { PanelCredits } from "@/components/panel-credits.tsx";

type PanelProps = {
  children?: ComponentChildren;
  className?: string;
  /** The page the feedback dialog opens over; unset, no feedback link. */
  feedbackFrom?: string;
};

/**
 * Shared panel for sidebars
 * - Mobile/tablet: bottom panel spanning full width
 * - Large screens: right sidebar
 */
export function Panel({ children, className, feedbackFrom }: PanelProps) {
  return (
    <aside
      className={clsx(
        "panel print:hidden col-span-3 grid grid-cols-subgrid place-content-start max-md:min-h-[min(30dvh,20rem)]",
        "border-t border-brand bg-panel py-fl-4",
        "max-md:text-fl-1",
        "lg:col-start-2 lg:col-span-1 lg:grid-rows-subgrid lg:row-span-full lg:px-fl-2",
        className,
      )}
    >
      {children}

      <PanelCredits className="not-first:mt-fl-4" feedbackFrom={feedbackFrom} />
    </aside>
  );
}
