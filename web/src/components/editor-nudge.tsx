import { clsx } from "clsx/lite";

import { Icon } from "@/components/icon.tsx";
import { PaperPlaneTilt } from "@/components/icons/paper-plane-tilt.ts";

type EditorNudgeProps = {
  /** Where Send it in goes; unset while the board can't be sent yet. */
  href?: string;
  /** With JS the link opens in place: it gets the href instead of a navigation. */
  onNavigate: (href: string) => void;
  className?: string;
};

/** Under the toolbar: sending the puzzle in, enabled once the board solves. */
export function EditorNudge({ href, onNavigate, className }: EditorNudgeProps) {
  return (
    <aside
      className={clsx(
        "flex flex-col place-content-center gap-2 p-2 px-3",
        "text-text-2 text-pretty",
        className,
      )}
    >
      <p className="min-w-[16ch] text-center leading-snug">Happy with it?</p>

      {href ? (
        <a
          href={href}
          className="btn"
          onClick={(event) => {
            event.preventDefault();
            onNavigate(href);
          }}
        >
          <Icon icon={PaperPlaneTilt} />
          Send it in
        </a>
      ) : (
        <button type="button" disabled className="btn">
          <Icon icon={PaperPlaneTilt} />
          Send it in
        </button>
      )}
    </aside>
  );
}
