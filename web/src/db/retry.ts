/** Retry only what the platform marks transient; an overloaded object is never retried. */
export function shouldRetry(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const flags: { retryable?: unknown; overloaded?: unknown } = error;
  return flags.retryable === true && flags.overloaded !== true;
}

/**
 * Runs a read on a fresh stub; a transient failure is tried once more on
 * another (a stub is broken after most exceptions). For reads only: a
 * retryable error doesn't promise the call didn't run.
 */
export async function readWithRetry<S, T>(
  make: () => S,
  call: (stub: S) => Promise<T>,
): Promise<T> {
  try {
    return await call(make());
  } catch (error) {
    if (!shouldRetry(error)) throw error;
    return await call(make());
  }
}
