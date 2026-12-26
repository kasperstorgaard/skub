import { DialogActions } from "@/components/dialog-actions.tsx";
import { Dialog } from "@/components/dialog.tsx";
import { Icon } from "@/components/icon.tsx";
import { ArrowRight } from "@/components/icons/arrow-right.ts";
import { SolvedDismiss } from "@/components/solved-dismiss.tsx";
import { STAR_PATH } from "@/components/star-path.ts";
import { getCelebrationCloseHref } from "@/game/url.ts";

type Props = {
  href: string;
  /** A puzzle on the device to go on to, when there is one. */
  nextSlug?: string;
};

/** A solve kept on the device: no stars until the server has scored it. */
export function OfflineSolveDialog({ href, nextSlug }: Props) {
  return (
    <Dialog closeHref={getCelebrationCloseHref(href)}>
      <div className="flex flex-col gap-fl-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-fl-2 font-semibold text-text-1">Solved!</h2>

          <Placeholders />
        </div>

        <p className="text-3 text-text-2 text-balance">
          Saved on this device. It's sent once you're back online.
        </p>
      </div>

      <DialogActions dismiss={<SolvedDismiss href={href} />}>
        <a href="/?offline" className="btn">
          More puzzles
        </a>

        {nextSlug && (
          <a href={`/puzzles/${nextSlug}`} className="btn">
            Next puzzle <Icon icon={ArrowRight} />
          </a>
        )}
      </DialogActions>
    </Dialog>
  );
}

function Placeholders() {
  const label = "Stars show once it's sent";

  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="inline-flex shrink-0 text-text-2 text-[calc(var(--text-fl-2)*1.25)]"
    >
      {[1, 2, 3].map((star) => (
        <svg
          key={star}
          width="1em"
          height="1em"
          viewBox="0 0 256 256"
          aria-hidden="true"
        >
          <path
            d={STAR_PATH}
            fill="none"
            stroke="currentColor"
            stroke-width="10"
            stroke-dasharray="20 24"
            stroke-linecap="round"
          />
        </svg>
      ))}
    </span>
  );
}
