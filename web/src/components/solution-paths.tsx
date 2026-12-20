import { clsx } from "clsx/lite";

import { Stars } from "@/components/stars.tsx";
import type { ListedPath, PathSolution } from "@/game/path-list.ts";

type SolutionPathsProps = {
  paths: ListedPath<PathSolution>[];
  /** The viewer's latest path, when it isn't among the shown ones */
  extra: ListedPath<PathSolution> | null;
  viewerId: string;
};

/** One row per path, a faint line between; the viewer's own path past the rest after a "…". */
export function SolutionPaths({ paths, extra, viewerId }: SolutionPathsProps) {
  return (
    <ol className="grid m-0 p-0 list-none divide-y divide-text-3/10">
      {paths.map((path) => (
        <PathItem key={path.canonicalKey} path={path} viewerId={viewerId} />
      ))}

      {extra && (
        <>
          <li className="p-0 py-fl-2 text-text-3" aria-hidden="true">
            …
          </li>
          <PathItem path={extra} viewerId={viewerId} />
        </>
      )}
    </ol>
  );
}

type PathItemProps = {
  path: ListedPath<PathSolution>;
  viewerId: string;
};

/** One path: its moves, the player who claimed it, then the ones who found it after. */
function PathItem({ path, viewerId }: PathItemProps) {
  const { claimer, others, more, you } = path;

  return (
    <li className="grid grid-cols-[2rem_1fr] items-baseline gap-x-fl-1 p-0 py-fl-2 first:pt-0 last:pb-0">
      <span
        className="text-4 tabular-nums text-text-3"
        title={`${path.moves} moves`}
      >
        {path.moves}
      </span>

      <div className="grid min-w-0">
        <span className="flex items-center gap-2 min-w-0">
          <Name
            name={claimer.name}
            isViewer={claimer.playerId === viewerId}
            className="text-4 font-medium"
          />
          <Stars kinds={claimer.stars} className="shrink-0 text-2" />
        </span>

        {(others.length > 0 || you) && (
          <ul className="m-0 p-0 list-none text-1 text-text-3">
            {others.map((solution) => (
              <li key={solution.id} className="flex items-center gap-2 p-0">
                <Name
                  name={solution.name}
                  isViewer={solution.playerId === viewerId}
                  muted
                />
                <Stars kinds={solution.stars} className="shrink-0" />
              </li>
            ))}
            {you && (
              <li className="flex items-center gap-2 p-0">
                <span className="text-brand">you</span>
                <Stars kinds={you} className="shrink-0" />
              </li>
            )}
          </ul>
        )}
        {more > 0 && <span className="text-1 text-text-3">+ {more} more</span>}
      </div>
    </li>
  );
}

type NameProps = {
  name: string;
  isViewer: boolean;
  /** The quieter colour, for the players under a claimer */
  muted?: boolean;
  className?: string;
};

/** A player's name, in the brand colour for the viewer's own. */
function Name({ name, isViewer, muted, className }: NameProps) {
  return (
    <span
      className={clsx(
        "min-w-0 overflow-hidden text-ellipsis whitespace-nowrap",
        isViewer ? "text-brand" : muted ? "text-text-3" : "text-text-1",
        className,
      )}
    >
      {name}
    </span>
  );
}
