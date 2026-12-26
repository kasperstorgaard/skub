import { clsx } from "clsx/lite";
import type { ComponentChildren } from "preact";

import { Icon } from "@/components/icon.tsx";
import { ArrowLeft } from "@/components/icons/arrow-left.ts";
import { Trophy } from "@/components/icons/trophy.ts";
import { UserCircle } from "@/components/icons/user-circle.ts";

type Props = {
  /** label: where back goes, for screen readers and on hover */
  back?: { href: string; label?: string };
  hideProfile?: boolean;
  hideHighscore?: boolean;
  /** Shown at the start, on a page with no way back. */
  children?: ComponentChildren;
};

export function Header({ back, hideProfile, hideHighscore, children }: Props) {
  return (
    <header className="print:hidden flex items-center justify-between text-5 text-text-2">
      {back && (
        <a
          href={back.href}
          className={clsx(
            "inline-flex items-center justify-center min-w-[44px] min-h-[44px]",
            "text-5 no-underline text-inherit hover:text-link",
            // Shifted out as the icons on the right, mirrored
            "-translate-x-[calc((44px_-_1em)/2)]",
          )}
          aria-label={back.label ?? "Back"}
          title={back.label}
        >
          <Icon icon={ArrowLeft} />
        </a>
      )}
      {children}
      <div className="flex items-center ml-auto translate-x-[calc((44px_-_1em)/2)]">
        {!hideHighscore && (
          <a
            href="/highscore"
            className={clsx(
              "inline-flex items-center justify-center min-w-[44px] min-h-[44px]",
              // A step closer to profile: the gap is the tap boxes'
              "-me-1 no-underline text-inherit text-5 hover:text-link",
            )}
            aria-label="High score"
            title="High score"
          >
            <Icon icon={Trophy} className="text-[0.875em]" />
          </a>
        )}
        {!hideProfile && (
          <a
            href="/profile"
            className={clsx(
              "inline-flex items-center justify-center min-w-[44px] min-h-[44px]",
              "no-underline text-inherit text-5 hover:text-link",
            )}
            aria-label="Profile and settings"
          >
            <Icon icon={UserCircle} />
          </a>
        )}
      </div>
    </header>
  );
}
