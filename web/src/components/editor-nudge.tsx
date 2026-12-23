import { Cta } from "@/components/cta.tsx";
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
    <Cta kind="secondary" className={className}>
      <p className="min-w-[16ch] text-center leading-snug">Happy with it?</p>

      {href ? (
        <a
          href={href}
          className="btn"
          data-variant="quiet"
          onClick={(event) => {
            event.preventDefault();
            onNavigate(href);
          }}
        >
          <Icon icon={PaperPlaneTilt} />
          Send it in
        </a>
      ) : (
        <button type="button" disabled className="btn" data-variant="quiet">
          <Icon icon={PaperPlaneTilt} />
          Send it in
        </button>
      )}
    </Cta>
  );
}
