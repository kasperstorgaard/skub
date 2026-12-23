import { clsx } from "clsx/lite";
import type { ComponentChildren } from "preact";

type Props = {
  children?: ComponentChildren;
  status: number;
};

const cols = 8;
const rows = 4;

function Spaces({ wallX }: { wallX: number | null }) {
  return Array.from({ length: cols * rows }).map((_, i) => (
    <div
      key={i}
      className={clsx(
        "aspect-square rounded-1",
        "border-1 border-stone-9 border-r-stone-7 border-b-stone-7",
        wallX && i === wallX + 1 && "border-l-2 border-l-ui-4",
      )}
      style={{
        gridColumnStart: `${(i % cols) + 1}`,
        gridColumnEnd: `${(i % cols) + 2}`,
        gridRowStart: `${Math.floor(i / cols) + 1}`,
        gridRowEnd: `${Math.floor(i / cols) + 2}`,
      }}
    />
  ));
}

function Destination() {
  return (
    <div className="col-7 row-1 aspect-square place-self-center border-2 border-ui-1 pointer-events-none">
      <svg className="text-ui-1" viewBox="0 0 100 100" aria-hidden="true">
        <line
          x1={0}
          y1={0}
          x2={100}
          y2={100}
          strokeWidth={3}
          stroke="currentColor"
        />
        <line
          x1={0}
          y1={100}
          x2={100}
          y2={0}
          strokeWidth={3}
          stroke="currentColor"
        />
      </svg>
    </div>
  );
}

function Puck({ status }: { status: number }) {
  return (
    <div
      className={clsx(
        "col-1 row-1 p-(--pad)",
        "w-full aspect-square place-self-center",
        "translate-x-[calc((var(--space-w)+var(--gap))*var(--x))]",
        "translate-y-[calc((var(--space-w)+var(--gap))*var(--y,0))]",
        "transition-transform ease-out",
      )}
      style={{
        "--pad": "var(--size-2)",
        animation:
          status === 404
            ? "puck-404 4s ease-in-out infinite"
            : "puck-500 3s ease-in-out infinite",
      }}
    >
      <div className="w-full h-full bg-ui-2 rounded-round" />
    </div>
  );
}

/** The board behind an error: the puck circles on a 404, and bumps a wall otherwise. */
export function ErrorAnimation({ children, status }: Props) {
  const wallX = status === 404 ? null : 4;

  return (
    <>
      <div
        style={{
          "--gap": "var(--size-1)",
          "--space-w": "clamp(32px, 8vw, 48px)",
        }}
        className="grid gap-(--gap) grid-cols-[repeat(8,var(--space-w))] grid-rows-[repeat(2,var(--space-w))]"
      >
        <Spaces wallX={wallX} />
        {status !== 404 && <Destination />}
        <Puck status={status} />

        {children}

        <div className="col-1 row-[1/5] flex w-full items-center justify-center">
          <h2 className="leading-flat text-fl-2 text-center [text-orientation:upright] [writing-mode:vertical-rl] tracking-[-0.4em]">
            {status}
          </h2>
        </div>
      </div>

      <style>
        {`
        @keyframes puck-404 {
          0%, 10% { --x: 0; --y: 0 }
          25%, 35% { --x: ${cols - 1}; --y: 0 }
          50%, 60% { --x: ${cols - 1}; --y: ${rows - 1} }
          75%, 85% { --x: 0; --y: ${rows - 1} }
        }

        @keyframes puck-500 {
          0%, 10% { --x: 0 }
          35%, 70% { --x: ${wallX} }
          90%, 100% { --x: 0 }
        }
      `}
      </style>
    </>
  );
}
