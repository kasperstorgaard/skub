/**
 * Whether a request may use the e2e seeding endpoints. `secret` is
 * `ServerEnv.e2eSecret`: unset in production, so nothing opens there.
 */
export function isE2eAuthorized(
  secret: string | undefined,
  request: Request,
): boolean {
  if (!secret) return false;
  return request.headers.get("x-e2e-secret") === secret;
}
