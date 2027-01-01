import { clsx } from "clsx/lite";

import { Icon } from "@/components/icon.tsx";
import { ArrowLeft } from "@/components/icons/arrow-left.ts";
import { Trophy } from "@/components/icons/trophy.ts";
import { UserCircle } from "@/components/icons/user-circle.ts";
import { WifiSlash } from "@/components/icons/wifi-slash.ts";
import { getBackLink } from "@/game/url.ts";

type Props = {
  /** label: where back goes, for screen readers and on hover */
  back?: { href: string; label?: string };
  /** Offline, back goes home instead. */
  homeOffline?: boolean;
  hideProfile?: boolean;
  hideHighscore?: boolean;
};

/** Offline, in the icons' place; the guard answers the tap. */
function OfflineButton() {
  return (
    <button
      type="button"
      data-offline-button
      aria-haspopup="dialog"
      className={clsx(
        "hidden in-data-offline:inline-flex items-center gap-2 min-h-[44px] ml-auto",
        "p-0 border-0 bg-transparent cursor-pointer text-inherit hover:text-link",
      )}
    >
      <Icon icon={WifiSlash} />
      <span className="text-2">Offline</span>
    </button>
  );
}

function BackLink({
  href,
  label,
  className,
}: NonNullable<Props["back"]> & { className: string }) {
  return (
    <a
      href={href}
      className={clsx(
        className,
        "items-center justify-center min-w-[44px] min-h-[44px]",
        "text-5 no-underline text-inherit hover:text-link",
        // Shifted out as the icons on the right, mirrored
        "-translate-x-[calc((44px_-_1em)/2)]",
      )}
      aria-label={label ?? "Back"}
      title={label}
    >
      <Icon icon={ArrowLeft} />
    </a>
  );
}

/** The page's way back, and home in its place when asked for offline. */
function Back({ back, homeOffline }: Pick<Props, "back" | "homeOffline">) {
  return (
    <>
      {back && (
        <BackLink
          {...back}
          className={clsx(
            "inline-flex",
            homeOffline && "in-data-offline:hidden",
          )}
        />
      )}
      {homeOffline && (
        <BackLink
          {...getBackLink(null)}
          className="hidden in-data-offline:inline-flex"
        />
      )}
    </>
  );
}

export function Header({
  back,
  homeOffline,
  hideProfile,
  hideHighscore,
}: Props) {
  return (
    <header className="print:hidden flex items-center justify-between text-5 text-text-2">
      <Back back={back} homeOffline={homeOffline} />
      <OfflineButton />
      <div className="flex items-center ml-auto translate-x-[calc((44px_-_1em)/2)] in-data-offline:hidden">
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
