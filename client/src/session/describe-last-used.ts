const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const WEEK_MS = 7 * DAY_MS;
const RELATIVE = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

export function describeLastUsed(lastUsedAt: number, now: number): string {
  const age = now - lastUsedAt;
  if (age < MINUTE_MS) {
    return "Last used just now";
  }
  if (age < HOUR_MS) {
    return `Last used ${RELATIVE.format(-Math.floor(age / MINUTE_MS), "minute")}`;
  }
  if (age < DAY_MS) {
    return `Last used ${RELATIVE.format(-Math.floor(age / HOUR_MS), "hour")}`;
  }
  if (age < WEEK_MS) {
    return `Last used ${RELATIVE.format(-Math.floor(age / DAY_MS), "day")}`;
  }
  return `Last used on ${DATE.format(lastUsedAt)}`;
}
