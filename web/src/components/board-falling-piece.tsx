import { clsx } from "clsx/lite";
import { useEffect, useState } from "preact/hooks";

import type { FallingPiece } from "@/game/move-animation.ts";

type BoardFallingPieceProps = FallingPiece & {
  onDone: () => void;
};

/**
 * A piece on its way into a hole: it slides the last leg like any other move,
 * then the inner shape scales away once it has arrived. Mounting at `from` and
 * moving on the next frame is what gives the transition something to animate.
 */
export function BoardFallingPiece({
  type,
  from,
  to,
  onDone,
}: BoardFallingPieceProps) {
  const [at, setAt] = useState(from);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setAt(to));
    return () => cancelAnimationFrame(frame);
  }, [to]);

  return (
    <div
      style={{
        "--x": at.x,
        "--y": at.y,
        "--pad": "min(20%,var(--size-2))",
      }}
      className={clsx(
        "grid col-start-1 row-start-1 w-full h-full p-(--pad) pointer-events-none",
        "translate-x-[calc((var(--space-w)+var(--gap))*var(--x))]",
        "translate-y-[calc((var(--space-w)+var(--gap))*var(--y))]",
        "transition-transform duration-(--piece-speed,200ms) ease-out",
      )}
    >
      <div
        onTransitionEnd={onDone}
        className={clsx(
          "w-full h-full origin-center",
          type === "puck" && "board-puck bg-ui-2 rounded-round",
          type === "blocker" && "board-blocker bg-ui-3 rounded-1",
          "transition-all ease-in duration-300 delay-(--piece-speed,200ms)",
          at === from ? "scale-100 opacity-100" : "scale-0 opacity-0",
        )}
      />
    </div>
  );
}
