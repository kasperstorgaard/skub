import { clsx } from "clsx/lite";

import { Icon } from "@/components/icon.tsx";
import { LightningFill } from "@/components/icons/lightning-fill.ts";

type FlashSwitchProps = {
  /** The Flash route: a form post that turns Flash on or off. */
  action: string;
  isOn: boolean;
  /** The toolbar's button classes. */
  className: string;
  iconClassName: string;
};

/**
 * The Flash tool, a form that works without JS. Off, it starts a fresh Flash
 * board and keeps Flash on for the day; on, lit in the pearl, it turns it off.
 */
export function FlashSwitch({
  action,
  isOn,
  className,
  iconClassName,
}: FlashSwitchProps) {
  return (
    <form method="post" action={action} className="contents">
      <input type="hidden" name="flash" value={isOn ? "off" : "on"} />
      <button
        type="submit"
        role="switch"
        aria-checked={isOn}
        aria-label="Flash"
        title={
          isOn
            ? "Flash mode: on for this puzzle today"
            : "Flash mode: same board, shorter puzzle, fewer stars"
        }
        className={clsx(
          className,
          "cursor-pointer",
          // On: faint pearl fill, slow glow
          isOn &&
            "bg-(image:--pearl-border-faint) border-transparent motion-safe:flash-pulse",
        )}
      >
        <Icon icon={LightningFill} className={iconClassName} />
      </button>
    </form>
  );
}
