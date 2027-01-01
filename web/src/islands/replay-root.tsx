import { useEffect, useState } from "preact/hooks";

import { Board } from "@/components/board.tsx";
import { Icon } from "@/components/icon.tsx";
import { Play } from "@/components/icons/play.ts";
import { getReplay, trackPieces } from "@/game/move-animation.ts";
import { derivePlayState } from "@/game/puzzle-state.ts";
import type { Puzzle } from "@/game/types.ts";

type ReplayRootProps = {
  /** The replay's URL: its moves are the ones played. */
  href: string;
  /** `board` is where the replay opens: after the solve's start. */
  puzzle: Pick<Puzzle, "board" | "minMoves">;
};

/**
 * The one island on a replay page: the solved board, which plays its moves
 * once hydrated. Server-rendered animation would restart as Preact takes over.
 * Until then, with JS, its pieces show where the replay begins.
 */
export function ReplayRoot({ href, puzzle }: ReplayRootProps) {
  const play = derivePlayState(new URL(href), puzzle);
  const [isHydrated, setIsHydrated] = useState(false);
  // A new key remounts the board, which restarts the animation
  const [run, setRun] = useState(0);

  useEffect(() => setIsHydrated(true), []);

  return (
    <div className="grid gap-fl-2">
      <Board
        key={run}
        board={play.board}
        moves={play.moves}
        pieces={trackPieces(puzzle.board, play.moves)}
        replay={isHydrated ? getReplay(puzzle.board, play.moves) : undefined}
        opening={isHydrated ? undefined : trackPieces(puzzle.board, [])}
        href={href}
        solved={play.solved}
        locked
      />

      <div className="flex flex-col items-center gap-2 place-self-center">
        <p className="m-0 text-2 text-text-2">Didn't catch it?</p>
        <a
          href={href}
          className="btn"
          data-offline-ok
          onClick={(event) => {
            event.preventDefault();
            setRun(run + 1);
          }}
        >
          <Icon icon={Play} />
          Watch again
        </a>
      </div>
    </div>
  );
}
