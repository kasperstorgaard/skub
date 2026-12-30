// Cloudflare's codes for Tor and unknown, which are not places.
const NOT_PLACES = new Set(["T1", "XX"]);

/** PostHog's coarse location properties from Cloudflare's request data: country, continent, timezone only. */
export function getLocationProperties(cf: {
  country?: string;
  continent?: string;
  timezone?: string;
}): Record<string, string> {
  const country =
    cf.country && !NOT_PLACES.has(cf.country) ? cf.country : undefined;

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
