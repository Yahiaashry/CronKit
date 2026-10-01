import { ApiError } from "@/lib/errors";

/** All IANA timezones known to the runtime, with UTC pinned first. */
export function listTimezones(): string[] {
  let zones: string[] = [];
  try {
    zones = Intl.supportedValuesOf("timeZone");
  } catch {
    zones = ["UTC", "Africa/Cairo", "Africa/Lagos", "America/New_York", "Asia/Dubai", "Europe/London"];
  }
  return ["UTC", ...zones.filter((z) => z !== "UTC")];
}

export function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Resolve the timezone for a request, defaulting to UTC; throws 422 if unknown. */
export function resolveTimezone(tz?: string): string {
  const value = tz ?? "UTC";
  if (!isValidTimezone(value)) {
    throw new ApiError(422, "INVALID_TIMEZONE", `Unknown timezone "${value}". Use an IANA name like "Africa/Cairo".`);
  }
  return value;
}
