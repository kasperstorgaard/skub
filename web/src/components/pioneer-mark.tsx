import { Icon } from "@/components/icon.tsx";
import { Path } from "@/components/icons/path.ts";

const LABEL = "Pathfinder: first to find this path";

/** The mark of a path no one had found before; it sits left of the stars. `draw` draws it in. */
export function PioneerMark({
  className,
  draw,
}: {
  className?: string;
  draw?: boolean;
}) {
  return (
    <span
      role="img"
      aria-label={LABEL}
      title={LABEL}
      className={className}
      data-draw={draw || undefined}
    >
      <Icon icon={Path} />
    </span>
  );
}
