import { clsx } from "clsx/lite";

import { Icon } from "@/components/icon.tsx";
import { GithubLogo } from "@/components/icons/github-logo.ts";
import { LinkedinLogo } from "@/components/icons/linkedin-logo.ts";

type Props = { className?: string; iconOnly?: boolean };

/** GitHub and LinkedIn; `iconOnly` keeps the labels for screen readers below `sm`. */
export function CreditLinks({ className, iconOnly }: Props) {
  const link = clsx(
    "flex gap-1 text-text-2",
    iconOnly && "max-sm:p-2 max-sm:-m-2",
  );
  const iconClass = iconOnly ? "max-sm:text-4" : undefined;
  const label = iconOnly ? "max-sm:sr-only" : undefined;

  return (
    <div
      className={clsx(
        "flex text-2",
        iconOnly ? "max-sm:gap-fl-2 sm:gap-2" : "gap-2",
        className,
      )}
    >
      <a href="https://github.com/kasperstorgaard/ricochet" className={link}>
        <Icon icon={GithubLogo} className={iconClass} />
        <span className={label}>GitHub</span>
      </a>
      <a
        href="https://www.linkedin.com/in/kasper-storgaard-t-lead"
        className={link}
      >
        <Icon icon={LinkedinLogo} className={iconClass} />
        <span className={label}>LinkedIn</span>
      </a>
    </div>
  );
}
