import { describe, expect, it } from "vitest";
import { nextRuns, formatWithOffset } from "@/core/cron/nextRuns";
import { listTimezones, isValidTimezone } from "@/core/cron/timezones";

describe("nextRuns", () => {
  it("computes the next runs in a timezone", () => {
    const runs = nextRuns("0 9 * * 1-5", {
      timezone: "Africa/Cairo",
      count: 3,
      startFrom: "2026-10-01T00:00:00Z", // Thursday
    });
    expect(runs).toHaveLength(3);
    expect(runs[0]).toBe("2026-10-01T09:00:00+03:00");
    expect(runs[1]).toBe("2026-10-02T09:00:00+03:00");
    // 1-5 = Mon–Fri: after Fri Oct 2 the next run is Mon Oct 5
    expect(runs[2]).toBe("2026-10-05T09:00:00+03:00");
  });

  it("respects count and defaults count to 5", () => {
    expect(nextRuns("0 0 * * *", { count: 1, startFrom: "2026-01-01T00:00:00Z" })).toHaveLength(1);
    expect(nextRuns("0 0 * * *", { startFrom: "2026-01-01T00:00:00Z" })).toHaveLength(5);
  });

  it("handles step expressions", () => {
    const runs = nextRuns("*/15 9-17 * * 1-5", {
      count: 2,
      startFrom: "2026-10-05T09:00:00Z", // Monday 09:00 UTC; runs are strictly after start
    });
    expect(runs[0]).toBe("2026-10-05T09:15:00+00:00");
    expect(runs[1]).toBe("2026-10-05T09:30:00+00:00");
  });

  it("throws on invalid cron for schedule math", () => {
    expect(() => nextRuns("not a cron")).toThrow(/INVALID_CRON|must have/);
  });

  it("throws on invalid start_from", () => {
    expect(() => nextRuns("0 0 * * *", { startFrom: "garbage" })).toThrow(/start_from/);
  });
});

describe("formatWithOffset", () => {
  it("formats with the correct UTC offset", () => {
    const d = new Date("2026-09-30T06:00:00Z"); // 09:00 in Cairo (UTC+3)
    expect(formatWithOffset(d, "Africa/Cairo")).toBe("2026-09-30T09:00:00+03:00");
  });

  it("formats UTC as +00:00", () => {
    const d = new Date("2026-09-30T12:00:00Z");
    expect(formatWithOffset(d, "UTC")).toBe("2026-09-30T12:00:00+00:00");
  });

  it("handles negative offsets", () => {
    const d = new Date("2026-09-30T14:00:00Z"); // 10:00 in New York (UTC-4, EDT)
    expect(formatWithOffset(d, "America/New_York")).toBe("2026-09-30T10:00:00-04:00");
  });
});

describe("timezones", () => {
  it("lists a large set with UTC first", () => {
    const zones = listTimezones();
    expect(zones.length).toBeGreaterThan(400);
    expect(zones[0]).toBe("UTC");
    expect(zones).toContain("Africa/Cairo");
  });

  it("validates timezone names", () => {
    expect(isValidTimezone("Africa/Cairo")).toBe(true);
    expect(isValidTimezone("Not/AZone")).toBe(false);
  });
});
