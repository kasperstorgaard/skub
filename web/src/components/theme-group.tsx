import { clsx } from "clsx/lite";

import type { Theme } from "@/lib/themes.ts";

type Props = {
  label: string;
  themes: Theme[];
  /** The key of the player's theme. */
  active: string;
  className?: string;
};

/** A section of the theme picker: one submit button per theme. */
export function ThemeGroup({ label, themes, active, className }: Props) {
  return (
    <div className={clsx("flex flex-col gap-fl-1", className)}>
      <p className="text-text-2 font-5 text-3">{label}</p>
      <div className="flex gap-x-fl-1 gap-y-2 flex-wrap">
        {themes.map((theme) => (
          <button
            key={theme.key}
            type="submit"
            name="theme"
            value={theme.key}
            className="btn"
            aria-current={theme.key === active ? "true" : undefined}
          >
            <svg width="20" height="14" viewBox="0 0 20 14" aria-hidden="true">
              <circle cx="6" cy="7" r="6" fill={theme.surface} />
              <circle cx="14" cy="7" r="6" fill={theme.brand} />
            </svg>
            {theme.label}
          </button>
        ))}
      </div>
    </div>
  );
}
