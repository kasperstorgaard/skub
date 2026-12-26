import { useEffect, useState } from "preact/hooks";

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
  /** Settles when the solve is sent: whether the server took it. */
  answered: Promise<boolean>;
};

/** A solve kept on the device: no stars until the server has scored it. */
export function OfflineSolveDialog({ href, nextSlug, answered }: Props) {
  // A refused solve stays as it was
  const [isSaved, setSaved] = useState(false);
  useEffect(() => {
    answered.then(setSaved);
  }, []);

  return (
    <Dialog closeHref={getCelebrationCloseHref(href)}>
      <div className="flex flex-col gap-fl-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-fl-2 font-semibold text-text-1">Solved!</h2>

          <Outcome href={href} isSaved={isSaved} />
        </div>

        <p className="text-3 text-text-2 text-balance" role="status">
          {isSaved ? "Saved." : "Saved on this device until it can be sent."}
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

// The server has the stars once it has the solve: the same address shows them
function Outcome({ href, isSaved }: { href: string; isSaved: boolean }) {
  if (!isSaved) return <Placeholders />;

  return (
    <a href={href} className="btn">
      See your stars
    </a>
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
