import { clsx } from "clsx/lite";
import type { ComponentChildren } from "preact";

/** A card fixed at the bottom of the page. */
export function BannerCard({
  children,
  className,
}: {
  children: ComponentChildren;
  className?: string;
}) {
  return (
    <div
      className={clsx(
        "fixed top-auto bottom-1 left-0 max-w-screen right-0 p-5 m-0 z-5",
        "grid gap-5 rounded-cond-2 overflow-hidden bg-surface-2",
        "sm:max-w-88 max-lg:shadow-3",
        "md:bottom-fl-2 md:left-fl-2 md:right-auto",
        // Without JS it arrives with the page: a moving banner stalls a click
        "js:motion-safe:animate-slide-in-bottom js:motion-safe:md:animate-slide-in-left",
        className,
      )}
    >
      {children}
    </div>
  );
}
