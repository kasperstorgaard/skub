import { DISMISS } from "@/components/dismiss.ts";
import { getCelebrationCloseHref, getResetHref } from "@/game/url.ts";

/** A solved dialog's two ways out: close it, or the board again. */
export function SolvedDismiss({ href }: { href: string }) {
  return (
    <div className="flex flex-wrap justify-center gap-x-fl-2 gap-y-1">
      <a href={getCelebrationCloseHref(href)} className={DISMISS}>
        Close
      </a>

      <a href={getResetHref(href)} className={DISMISS}>
        Play again
      </a>
    </div>
  );
}
