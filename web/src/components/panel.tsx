import { clsx } from "clsx/lite";
import type { ComponentChildren } from "preact";

import {
  type PanelAsideProps,
  PanelCredits,
} from "@/components/panel-credits.tsx";

type PanelProps = PanelAsideProps & {
  linksInStats?: boolean;
  children?: ComponentChildren;
  className?: string;
};

/**
 * Shared panel for sidebars
 * - Mobile/tablet: bottom panel spanning full width
 * - Large screens: right sidebar
 */
export function Panel({
  children,
  className,
  linksInStats,
  ...asideProps
}: PanelProps) {
  return (
    <aside
      className={clsx(
        "panel print:hidden col-span-3 grid grid-cols-subgrid place-content-start max-md:self-end max-md:min-h-[min(100%,20dvh)]",
        "border-t border-brand bg-panel py-fl-4",
        "max-md:text-fl-1",
        "lg:col-start-2 lg:col-span-1 lg:grid-rows-subgrid lg:row-span-full lg:px-fl-2",
        className,
      )}
    >
      {children}

      <PanelCredits
        {...asideProps}
        linksInStats={linksInStats}
        className="not-first:mt-fl-4"
      />
    </aside>
  );
}
