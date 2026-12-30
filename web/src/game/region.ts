/** The third of the world a solve is made from; each has its own Pathfinder race. */
export type Region = "americas" | "europe_africa" | "asia_oceania";

// A January instant: daylight saving never moves a zone to another region.
const OFFSET_AT = new Date("2026-01-15T12:00:00Z");

/** The region of an IANA time zone, by its UTC offset; no zone, no region. */
export function getRegion(timezone: string | undefined): Region | undefined {
  if (!timezone) return undefined;
  const offset = getOffsetHours(timezone);
  if (offset < -2) return "americas";
  return offset <= 4 ? "europe_africa" : "asia_oceania";
}

function getOffsetHours(timeZone: string): number {
  // "GMT", "GMT-03:00" or "GMT+05:30"
  const name = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "longOffset",
  })
    .formatToParts(OFFSET_AT)
    .find((part) => part.type === "timeZoneName")!.value;
  const [hours, minutes = 0] = name.slice("GMT".length).split(":").map(Number);
  return hours + (Math.sign(hours) * minutes) / 60;
}
