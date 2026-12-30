import { getRegion, type Region } from "@/game/region.ts";

/** The region a request comes from, by the time zone Cloudflare gives it. */
export function getRequestRegion(request: Request): Region | undefined {
  return getRegion(request.cf?.timezone as string | undefined);
}
