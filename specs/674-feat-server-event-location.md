# Server events say which country and timezone they come from

Server events (game events, `$pageview`, exceptions) carry no location: `$geoip_disable` is on so PostHog doesn't place every visitor in the Worker's datacenter, and the IP is never sent. So PostHog's location breakdowns are empty.

## Approach

- Cloudflare already knows the coarse place a request comes from (`request.cf`). A pure function turns its country, continent and timezone into PostHog's own `$geoip_country_code`, `$geoip_country_name`, `$geoip_continent_code` and `$geoip_time_zone`; the country name comes from `Intl.DisplayNames`.
- One shared place in `analytics.ts` adds them to every server event, accepted or not. For accepted visitors, the same values also go in `$set`, so the person carries a location.
- No `cf` (`astro dev`, partial previews): the properties are left out.
- Cloudflare's Tor and unknown codes (`T1`, `XX`) are not places and are skipped.
- The cookie policy says it: country and timezone from the network, still no IP kept.

## Non-goals

- Anything finer than country and timezone: no city, region, coordinates or postal code. The IP is still never sent.
- Known gap: `$browser`, `$os` and `$device_type` are empty on server pageviews, because PostHog doesn't parse the user agent for server events. No UA parser here.
