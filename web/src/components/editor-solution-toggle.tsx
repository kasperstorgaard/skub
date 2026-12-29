import { clsx } from "clsx/lite";

import { Icon } from "@/components/icon.tsx";
import { EyeSlash } from "@/components/icons/eye-slash.ts";
import { Eye } from "@/components/icons/eye.ts";

type EditorSolutionToggleProps = {
  /** Whether the solution shows on the board. */
  on: boolean;
  onChange: (on: boolean) => void;
  /** Changes colour with the switch. */
  children: preact.ComponentChildren;
};

/**
 * Shows the solution on the board. The icon says what clicking will do, and
 * `children` stay where they are, changing colour while it's on.
 */
export function EditorSolutionToggle({
  on,
  onChange,
  children,
}: EditorSolutionToggleProps) {
  return (
    <label
      title={on ? "Hide the solution" : "Show the solution on the board"}
      // Scales with the badge's text
      className="group grid grid-cols-2 place-items-stretch shrink-0 h-[2em] w-[4em] cursor-pointer"
    >
      <input
        type="checkbox"
        role="switch"
        aria-label="Overlay"
        className="peer sr-only"
        checked={on}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />

      <span
        aria-hidden="true"
        className={clsx(
          "grid place-items-center bg-surface-1 text-text-2 shadow-inner",
          "group-hover:text-text-1",
          "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-[-3px]",
          "peer-focus-visible:outline-text-1",
        )}
      >
        <Icon icon={on ? EyeSlash : Eye} />
      </span>

      <span
        className={clsx(
          "transition-colors duration-200 ease-out motion-reduce:transition-none",
          "group-hover:brightness-125",
          on ? "bg-text-2 text-surface-1" : "bg-surface-3",
        )}
      >
        {children}
      </span>
    </label>
  );
}
