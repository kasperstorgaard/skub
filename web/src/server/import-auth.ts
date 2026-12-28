import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Whether a request may import. `secret` is `ServerEnv.importSecret`: unset,
 * nothing opens. Hashed, as the comparison needs equal lengths.
 */
export function isImportAuthorized(
  secret: string | undefined,
  request: Request,
): boolean {
  if (!secret) return false;
  const given = request.headers.get("x-import-secret") ?? "";
  return timingSafeEqual(hash(given), hash(secret));
}

function hash(value: string) {
  return createHash("sha256").update(value).digest();
}
