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

/** Solves in a Web Worker started per call, so nothing loads until a hint is asked for. */
export function solveInWorker(
  board: Board,
  /** Aborting stops the Worker and rejects. */
  signal?: AbortSignal,
): Promise<Move[]> {
  const coarse = matchMedia("(pointer: coarse)").matches;
  const request: SolveRequest = {
    board,
    maxStates: coarse ? PHONE_MAX_STATES : DESKTOP_MAX_STATES,
  };

  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL("../game/solver-worker.ts", import.meta.url),
      { type: "module" },
    );
    const timer = setTimeout(() => {
      worker.terminate();
      reject(new SolveFailed("budget", "Solver timed out"));
    }, SOLVE_TIMEOUT_MS);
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
      if (e.data.type === "solution") {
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
