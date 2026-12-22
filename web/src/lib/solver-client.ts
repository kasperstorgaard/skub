import type { SolveRequest } from "@/game/solver-worker.ts";
import type { SolverErrorReason, SolverEvent } from "@/game/solver.ts";
import type { Board, Move } from "@/game/types.ts";

const PHONE_MAX_STATES = 500_000;
const DESKTOP_MAX_STATES = 3_000_000;
const SOLVE_TIMEOUT_MS = 1500;

/** A solve that ended without a solution; `reason` tells running out of budget from a crash. */
export class SolveFailed extends Error {
  constructor(
    readonly reason: SolverErrorReason,
    message: string,
  ) {
    super(message);
  }
}

type SolveOptions = {
  /** Aborting stops the Worker and rejects. */
  signal?: AbortSignal;
  /** Gives up as out of budget after this long; a hint's default is short. */
  timeoutMs?: number;
  /** Called with the depth searched so far. */
  onProgress?: (depth: number) => void;
  /** Short hashes of boards that may not be solved: rejects as `invalid`. */
  corpus?: string[];
};

function toRequest(board: Board, corpus?: string[]): SolveRequest {
  const coarse = matchMedia("(pointer: coarse)").matches;
  return {
    board,
    maxStates: coarse ? PHONE_MAX_STATES : DESKTOP_MAX_STATES,
    corpus,
  };
}

/** Solves in a Web Worker started per call, so nothing loads until a solve is asked for. */
export function solveInWorker(
  board: Board,
  {
    signal,
    timeoutMs = SOLVE_TIMEOUT_MS,
    onProgress,
    corpus,
  }: SolveOptions = {},
): Promise<Move[]> {
  const request = toRequest(board, corpus);

  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL("../game/solver-worker.ts", import.meta.url),
      { type: "module" },
    );
    const timer = setTimeout(() => {
      worker.terminate();
      reject(new SolveFailed("budget", "Solver timed out"));
    }, timeoutMs);
    const finish = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      worker.terminate();
    };
    const onAbort = () => {
      finish();
      reject(new Error("Solver aborted"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });

    worker.addEventListener("message", (e: MessageEvent<SolverEvent>) => {
      if (e.data.type === "progress") {
        onProgress?.(e.data.depth);
      } else if (e.data.type === "solution") {
        finish();
        resolve(e.data.moves);
      } else if (e.data.type === "error") {
        finish();
        reject(new SolveFailed(e.data.reason, e.data.message));
      }
    });
    worker.addEventListener("error", () => {
      finish();
      reject(new SolveFailed("failed", "Solver failed"));
    });
    // oxlint-disable-next-line unicorn/require-post-message-target-origin -- Worker.postMessage has no origin
    worker.postMessage(request);
  });
}
