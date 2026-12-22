import { clsx } from "clsx/lite";
import { useRef } from "preact/hooks";

import { Icon } from "@/components/icon.tsx";
import { PencilSimple } from "@/components/icons/pencil-simple.ts";

type EditableNameProps = {
  name: string;
  /** Shown while there is no name. */
  defaultValue: string;
  /** Called with the trimmed text once editing leaves the name. */
  onChange: (name: string) => void;
  className?: string;
};

/** A heading whose text can be edited in place. */
export function EditableName({
  name,
  defaultValue,
  onChange,
  className,
}: EditableNameProps) {
  const textRef = useRef<HTMLSpanElement>(null);

  return (
    <h1 className={clsx("flex items-center gap-fl-1", className)}>
      <span
        ref={textRef}
        contentEditable
        role="textbox"
        aria-label="Name"
        onBlur={(event) => {
          const next = event.currentTarget.textContent?.trim() ?? "";
          if (next !== name) onChange(next);
        }}
        tabIndex={0}
      >
        {name || defaultValue}
      </span>

      <button
        type="button"
        aria-label="edit name"
        onClick={() => textRef.current?.focus()}
        className="flex items-center bg-transparent m-0 p-0"
      >
        <Icon icon={PencilSimple} className="text-text-2 text-fl-0" />
      </button>
    </h1>
  );
}
