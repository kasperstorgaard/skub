import { getRegion } from "@/game/region.ts";

// Cloudflare's codes for Tor and unknown, which are not places.
const NOT_PLACES = new Set(["T1", "XX"]);

/** PostHog's coarse location properties from Cloudflare's request data: country, continent, timezone only. */
export function getLocationProperties(cf: {
  country?: string;
  continent?: string;
  timezone?: string;
}): Record<string, string> {
  const country = getCountry(cf.country);

  return {
    ...(country
      ? {
          $geoip_country_code: country,
          $geoip_country_name: new Intl.DisplayNames("en", {
            type: "region",
          }).of(country) as string,
        }
      : {}),
    ...(cf.continent && !NOT_PLACES.has(cf.continent)
      ? { $geoip_continent_code: cf.continent }
      : {}),
    ...(cf.timezone ? { $geoip_time_zone: cf.timezone } : {}),
  };
}

/** Where a solve was sent from: no city or IP, but a time zone can narrow a large country. */
export function getSolveLocation(request: { cf?: unknown }) {
  const { country, timezone } = (request.cf ?? {}) as {
    country?: string;
    timezone?: string;
  };

  return {
    region: getRegion(timezone),
    country: getCountry(country),
    timezone,
  };
}

function getCountry(code: string | undefined): string | undefined {
  return code && !NOT_PLACES.has(code) ? code : undefined;
}
