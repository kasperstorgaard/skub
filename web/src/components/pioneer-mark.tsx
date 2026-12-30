import { getPioneerMark } from "@/components/get-pioneer-mark.ts";
import { Icon } from "@/components/icon.tsx";
import type { Region } from "@/game/region.ts";

/** The mark of a path no one had found before; it sits left of the stars. `draw` draws it in. */
export function PioneerMark({
  region,
  className,
  draw,
}: {
  /** The viewer's, on their own mark only. */
  region?: Region;
  className?: string;
  draw?: boolean;
}) {
  const { icon, label } = getPioneerMark(region);

  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={className}
      data-draw={draw || undefined}
    >
      <Icon icon={icon} />
    </span>
  );
}
