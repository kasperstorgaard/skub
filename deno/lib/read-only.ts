export const READ_ONLY_MESSAGE =
  "Skub is moving to a new home and is read-only for a moment. Try again shortly.";

// Writes that stay open: login, cookie-only consent, flash and hint, a solve that only computes.
const ALLOWED = [
  /^\/auth\//,
  /^\/api\/consent$/,
  /^\/api\/solve$/,
  /^\/api\/e2e\//,
  /^\/puzzles\/[^/]+\/flash$/,
  /^\/puzzles\/[^/]+\/hint$/,
];

// GET routes that write a draft to KV.
const WRITING_GETS = [
  /^\/puzzles\/build\/reset$/,
  /^\/candidates\/[^/]+\/edit$/,
];

const SAFE_METHODS = ["GET", "HEAD", "OPTIONS"];

/** Whether a request would write, and so is refused in read-only mode. */
export function isWriteRefused(
  method: string,
  pathname: string,
  readOnly: boolean,
): boolean {
  if (!readOnly) return false;
  if (ALLOWED.some((pattern) => pattern.test(pathname))) return false;
  if (SAFE_METHODS.includes(method)) {
    return WRITING_GETS.some((pattern) => pattern.test(pathname));
  }
  return true;
}
