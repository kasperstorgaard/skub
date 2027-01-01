import type { APIContext, MiddlewareNext } from "astro";
import { defineMiddleware } from "astro:middleware";

import { readWithRetry } from "@/db/retry.ts";
import { auth, newPlayerId, player } from "@/db/store.ts";
import { getTodaysPuzzleNumber } from "@/game/date.ts";
import { buildProgress, mergeProgress } from "@/game/progress.ts";
import { pickDaySet } from "@/game/recommendation.ts";
import type { PuzzleManifestEntry } from "@/game/types.ts";
import { buildLinkHeader } from "@/lib/early-hints.ts";
import { trackPageview } from "@/server/analytics.ts";
import {
  clearLegacyAuthSession,
  type ProgressCookie,
  type Profile,
  type Session,
  clearProfileCookie,
  encodeProfile,
  getDaySetCookie,
  getLegacyAuthSessionId,
  getLegacyUserId,
  getProfileCookie,
  getProgressCookie,
  getSessionCookie,
  setDaySetCookie,
  setLegacyAuthSessionId,
  setLegacyUserId,
  setProfileCookie,
  setSessionCookie,
  signProfile,
  writeProgressCookie,
} from "@/server/cookies.ts";
import { type Identity, resolveIdentity } from "@/server/identity.ts";
import { shouldCountPageview } from "@/server/pageview.ts";
import {
  buildProfile,
  emptyProgress,
  type Player,
  isProfileFor,
  isResyncDue,
  legacyWrites,
} from "@/server/player.ts";
import { getPuzzleManifest } from "@/server/puzzles.ts";
import { readEnv } from "@/server/read-env.ts";
import { buildSecurityHeaders } from "@/server/security-headers.ts";
import { withoutOverridden } from "@/server/set-cookies.ts";
import { sharedAssets } from "@/server/stylesheets.ts";
import { answerSwitchCheck } from "@/server/switch-check.ts";

type Keys = Parameters<typeof getProgressCookie>[2];

async function identify(request: Request, secret: string) {
  const { headers } = request;
  const profile = await getProfileCookie(request, secret);
  const authSessionId = getLegacyAuthSessionId(headers);
  const userId = getLegacyUserId(headers);
  const session = await getSessionCookie(headers, secret);
  const identity = await resolveIdentity(
    {
      session,
      profile,
      authSessionId,
      userId,
      now: Date.now(),
    },
    {
      findLegacySession: (id) =>
        readWithRetry(auth, (stub) => stub.findLegacySession(id)),
      hasSession: async (playerId, id) =>
        (await readWithRetry(
          () => player(playerId),
          (stub) => stub.getSession(id),
        )) !== null,
      newPlayerId,
    },
  );
  return { identity, session, profile, authSessionId, userId };
}

/** The session cookie to write, if the one that arrived won't do. */
function nextSession(
  { source, playerId, verifiedAt }: Identity,
  {
    session,
    authSessionId,
  }: { session: Session | null; authSessionId?: string },
): Session | undefined {
  if (source === "session") {
    return session && verifiedAt
      ? { ...session, checkedAt: verifiedAt }
      : undefined;
  }
  // A legacy login keeps its record's id, so logout ends this cookie too.
  if (source === "legacy-session" && authSessionId) {
    const login = { login: true as const, checkedAt: verifiedAt };
    return { sessionId: authSessionId, playerId, ...login };
  }
  return { sessionId: crypto.randomUUID(), playerId };
}

/** Both halves of the player's record, in one round trip. */
function readRecord(playerId: string) {
  return readWithRetry(
    () => player(playerId),
    (stub) => Promise.all([stub.getProfile(), stub.readProgress()]),
  );
}

/**
 * Reads the PlayerDO only for what the cookies lack, or for both when a resync
 * is due; a new player has no record.
 */
async function rebuild(
  playerId: string,
  {
    source,
    sessionId,
    manifest,
  }: { source: string; sessionId?: string; manifest: PuzzleManifestEntry[] },
  cookies: { profile: Profile | null; progress: ProgressCookie | null },
) {
  const own = isProfileFor(cookies.profile, playerId) ? cookies.profile : null;
  const isDue = isResyncDue(own, Date.now());
  const hasProfile = own !== null && !isDue;
  const hasProgress = cookies.progress !== null && !isDue;
  const missing = !hasProfile || !hasProgress;
  let record;
  try {
    record = source !== "new" && missing ? await readRecord(playerId) : null;
  } catch (error) {
    // Valid cookies only due a resync still render; the next request retries.
    if (!own || !cookies.progress) throw error;
    console.error(error);
    return {
      hasProfile: true,
      hasProgress: true,
      profile: own,
      progress: cookies.progress,
    };
  }
  const current = cookies.progress ?? emptyProgress;
  return {
    hasProfile,
    hasProgress,
    profile: hasProfile
      ? own
      : buildProfile(playerId, record?.[0] ?? null, {
          sessionId: sessionId ?? own?.sessionId,
          now: Date.now(),
        }),
    // Merged, as the store may not have the latest solve yet.
    progress:
      !hasProgress && record
        ? mergeProgress(current, buildProgress(record[1], manifest))
        : current,
  };
}

async function writeCookies(
  out: Headers,
  keys: Keys & { secure: boolean },
  {
    current,
    had,
  }: { current: Player; had: { profile: boolean; progress: boolean } },
) {
  const { secret, secure } = keys;
  if (!had.profile) {
    const signed = await signProfile(encodeProfile(current.profile), secret);
    if (signed) setProfileCookie(out, signed, secure);
    else clearProfileCookie(out);
  }
  if (!had.progress) {
    await writeProgressCookie(out, current.progress, {
      ...keys,
      userId: current.id,
    });
  }
}

/** Clears a stale `auth_session`, and refreshes the legacy cookies due. */
function writeLegacyCookies(
  out: Headers,
  identity: Identity,
  {
    secure,
    ...arrived
  }: { authSessionId?: string; userId?: string; secure: boolean },
) {
  if (identity.staleAuthSession) clearLegacyAuthSession(out);
  const legacy = legacyWrites(identity, identity.playerId, arrived);
  if (legacy.authSessionId) {
    setLegacyAuthSessionId(out, legacy.authSessionId, secure);
  }
  if (legacy.userId) setLegacyUserId(out, legacy.userId, secure);
}

/** Today's set from its cookie, or a new one set on `out`. */
async function readDaySet(
  headers: Headers,
  out: Headers,
  {
    progress,
    manifest,
    secret,
    secure,
  }: Keys & { secure: boolean; progress: ProgressCookie },
) {
  const day = getTodaysPuzzleNumber();
  const saved = await getDaySetCookie(headers, secret);
  if (saved?.day === day) return saved.slugs;

  const slugs = pickDaySet(progress, { manifest, today: day });
  await setDaySetCookie(out, { day, slugs }, { secret, secure });
  return slugs;
}

/**
 * A copy of the response (its headers may be immutable) with the build's version,
 * the security headers, and `out`'s cookies the handler left alone.
 */
function withHeaders(
  upstream: Response,
  out: Headers,
  { secure, locals }: { secure: boolean; locals: App.Locals },
): Response {
  const response = new Response(upstream.body, upstream);
  // The service worker keeps a build's files while a tab runs on it
  response.headers.set("x-build", BUILD_VERSION);
  const isHtml = !!response.headers
    .get("content-type")
    ?.startsWith("text/html");
  const nonce = locals.cspNonce;
  const headers = buildSecurityHeaders({ isHtml, secure, nonce });
  for (const [name, value] of Object.entries(headers)) {
    response.headers.set(name, value);
  }
  const ours = withoutOverridden(
    out.getSetCookie(),
    response.headers.getSetCookie(),
  );
  for (const cookie of ours) {
    response.headers.append("set-cookie", cookie);
  }
  return response;
}

/** Early Hints: the edge turns this `Link` into a 103 on repeat visits to a page. */
function hintAssets(response: Response) {
  const isPage =
    response.status === 200 &&
    response.headers.get("content-type")?.startsWith("text/html");
  if (isPage) response.headers.set("link", buildLinkHeader(sharedAssets));
}

/** The response, with its hints, and counted when it is a page the player was shown. */
function shown(request: Request, response: Response) {
  hintAssets(response);
  if (shouldCountPageview(request, response)) trackPageview(request);
  return response;
}

async function recognise(
  { request, locals }: APIContext,
  next: MiddlewareNext,
) {
  const { cookieSigningKey: secret, secure } = readEnv();
  const manifest = await getPuzzleManifest();
  const keys = { secret, manifest };
  const out = new Headers();

  const arrived = await identify(request, secret);
  const { identity, profile, authSessionId, userId } = arrived;
  const { playerId, source } = identity;
  locals.identity = identity;
  locals.cspNonce = crypto.randomUUID();
  const progress = await getProgressCookie(request, playerId, keys);
  const rebuilt = await rebuild(
    playerId,
    {
      source,
      sessionId: source === "legacy-session" ? authSessionId : undefined,
      manifest,
    },
    { profile, progress },
  );
  locals.player = {
    id: playerId,
    profile: rebuilt.profile,
    progress: rebuilt.progress,
  };

  const own = { ...keys, secure };
  const picking = { ...own, progress: rebuilt.progress };
  locals.daySet = await readDaySet(request.headers, out, picking);

  const session = nextSession(identity, arrived);
  if (session) await setSessionCookie(out, session, { secret, secure });
  await writeCookies(out, own, {
    current: locals.player,
    had: { profile: rebuilt.hasProfile, progress: rebuilt.hasProgress },
  });

  writeLegacyCookies(out, identity, { authSessionId, userId, secure });

  const response = withHeaders(await next(), out, { secure, locals });
  return shown(request, response);
}

export const onRequest = defineMiddleware((context, next) =>
  // Temporary, goes with the switch: same path as every page, cookies dropped
  context.routePattern === "/switch-check"
    ? answerSwitchCheck(() => recognise(context, next))
    : recognise(context, next),
);
