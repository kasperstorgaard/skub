import { clsx } from "clsx/lite";
import type { ComponentChildren } from "preact";

type CtaProps = {
  /** Primary is the page's next step; secondary is a nudge. */
  kind: "primary" | "secondary";
  children: ComponentChildren;
  className?: string;
};

/** A call to action after a page's main content: one slot, two treatments. */
export function Cta({ kind, children, className }: CtaProps) {
  if (kind === "primary") {
    return (
      <div
        className={clsx(
          "grid justify-items-center gap-fl-2 mt-fl-2 print:hidden",
          className,
        )}
      >
        {children}
      </div>
    );
  }

  return (
    <aside
      className={clsx(
        "grid justify-items-center gap-fl-2 mt-fl-4 max-w-2xs mx-auto",
        "text-text-2 text-pretty print:hidden",
        className,
      )}
    >
      <hr className="cta-divider" />
      {children}
    </aside>
  );
}
