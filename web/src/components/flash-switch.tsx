import { clsx } from "clsx/lite";

import { Icon } from "@/components/icon.tsx";
import { LightningFill } from "@/components/icons/lightning-fill.ts";

type FlashSwitchProps = {
  /** The Flash route: a form post that turns Flash on. */
  action: string;
  /** The board with the Flash dialog open. */
  dialogHref: string;
  isOn: boolean;
  /** The Flash dialog was answered before, so the switch skips it. */
  isExplained: boolean;
  /** The toolbar's button classes. */
  className: string;
  iconClassName: string;
};

/**
 * The Flash tool. Off, it opens the Flash dialog the first time and turns
 * Flash on after that; on, it stays on for the day, lit in the pearl, and
 * opens the dialog again to explain it. Works without JS.
 */
export function FlashSwitch({
  action,
  dialogHref,
  isOn,
  isExplained,
  className,
  iconClassName,
}: FlashSwitchProps) {
  const icon = <Icon icon={LightningFill} className={iconClassName} />;

  if (isOn) {
    return (
      <a
        href={dialogHref}
        aria-label="Flash mode: on"
        title="Flash mode: on for this puzzle today"
        className={clsx(
          className,
          "cursor-pointer",
          // On: faint pearl fill, slow glow
          "bg-(image:--pearl-border-faint) border-transparent text-text-1",
          "motion-safe:flash-pulse",
        )}
      >
        {icon}
      </a>
    );
  }

  const props = {
    role: "switch",
    "aria-checked": "false",
    "aria-label": "Flash",
    title: "Flash mode: same board, shorter puzzle, fewer stars",
    className: clsx(className, "cursor-pointer"),
  } as const;

  return isExplained ? (
    <form method="post" action={action} className="contents">
      <input type="hidden" name="flash" value="on" />
      <button type="submit" {...props}>
        {icon}
      </button>
    </form>
  ) : (
    <a href={dialogHref} {...props}>
      {icon}
    </a>
  );
}
