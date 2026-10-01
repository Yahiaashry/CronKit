import parser from "cron-parser";
import { ApiError } from "@/lib/errors";
import { resolveTimezone } from "./timezones";

export interface NextRunsOptions {
  timezone?: string;
  count?: number;
  startFrom?: string;
}

/**
 * Compute the next N run times of a cron expression in a timezone.
 * Uses cron-parser for the schedule math; Intl for offset formatting.
 */
export function nextRuns(cron: string, opts: NextRunsOptions = {}): string[] {
  const tz = resolveTimezone(opts.timezone);
  const count = opts.count ?? 5;

  let start: Date;
  if (opts.startFrom) {
    // Offset-less timestamps are ambiguous; pin them to UTC so results do not
    // depend on the server's local timezone.
    const raw = opts.startFrom.trim();
    const ISO_WITHOUT_ZONE = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?)?$/;
    start = new Date(ISO_WITHOUT_ZONE.test(raw) ? `${raw}Z` : raw);
    if (isNaN(start.getTime())) {
      throw new ApiError(400, "MALFORMED_REQUEST", "start_from must be a valid ISO 8601 date.");
    }
  } else {
    start = new Date();
  }

  try {
    const interval = parser.parseExpression(cron, { currentDate: start, tz });
    const runs: string[] = [];
    for (let i = 0; i < count; i++) {
      runs.push(formatWithOffset(interval.next().toDate(), tz));
    }
    return runs;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new Error(`INVALID_CRON: ${err instanceof Error ? err.message : "could not compute run times"}`);
  }
}

/** Format an instant as `2026-10-01T09:00:00+03:00` in the target timezone. */
export function formatWithOffset(date: Date, timeZone: string): string {
  const local = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = local.formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";

  const offset = new Intl.DateTimeFormat("en", { timeZone, timeZoneName: "longOffset" })
    .formatToParts(date)
    .find((p) => p.type === "timeZoneName")?.value;

  // "GMT+03:00" → "+03:00", "GMT" → "+00:00"
  let offsetStr = "+00:00";
  if (offset && offset.startsWith("GMT") && offset.length > 3) {
    offsetStr = offset.slice(3);
  } else if (offset && offset.startsWith("UTC") && offset.length > 3) {
    offsetStr = offset.slice(3);
  }

  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}:${get("second")}${offsetStr}`;
}
