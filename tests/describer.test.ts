import { describe, expect, it } from "vitest";
import { parseCron } from "@/core/cron/parse";
import { describeCron } from "@/core/cron/describe";

describe("parseCron", () => {
  it("accepts a valid expression and canonicalizes names", () => {
    const result = parseCron("0 9 * * MON-FRI");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.canonical).toBe("0 9 * * 1-5");
    }
  });

  it("normalizes day-of-week 7 to 0", () => {
    const result = parseCron("0 0 * * 7");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.fields.dow).toBe("0");
  });

  it("rejects out-of-range values with field-level errors", () => {
    const result = parseCron("0 9 * * 8");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0].field).toBe("day_of_week");
      expect(result.errors[0].message).toContain("0-7");
    }
  });

  it("rejects minute 60", () => {
    const result = parseCron("60 * * * *");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0].field).toBe("minute");
  });

  it("rejects month 13 and accepts month names", () => {
    expect(parseCron("0 0 * 13 *").ok).toBe(false);
    const ok = parseCron("0 0 1 JAN *");
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.value.fields.month).toBe("1");
  });

  it("rejects wrong field counts", () => {
    expect(parseCron("0 9 * *").ok).toBe(false);
    expect(parseCron("0 9 * * * *").ok).toBe(false);
    expect(parseCron("").ok).toBe(false);
  });

  it("warns when both DOM and DOW are restricted", () => {
    const result = parseCron("0 0 1 * 1");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.warnings.map((w) => w.code)).toContain("DOM_AND_DOW_RESTRICTED");
    }
  });
});

describe("describeCron", () => {
  it("describes a simple weekday schedule", () => {
    const r = parseCron("0 9 * * 1-5");
    if (r.ok) expect(describeCron(r.value.fields)).toBe("At 09:00, Monday through Friday");
  });

  it("describes minute steps in a window", () => {
    const r = parseCron("*/15 9-17 * * 1-5");
    if (r.ok) {
      expect(describeCron(r.value.fields)).toBe(
        "Every 15 minutes, between 09:00 and 17:59, Monday through Friday",
      );
    }
  });

  it("describes every N minutes", () => {
    const r = parseCron("*/10 * * * *");
    if (r.ok) expect(describeCron(r.value.fields)).toBe("Every 10 minutes");
  });

  it("describes every N hours", () => {
    const r = parseCron("0 */2 * * *");
    if (r.ok) expect(describeCron(r.value.fields)).toBe("At minute 0 of every 2 hours");
  });

  it("describes every minute", () => {
    const r = parseCron("* * * * *");
    if (r.ok) expect(describeCron(r.value.fields)).toBe("Every minute");
  });

  it("describes weekends", () => {
    const r = parseCron("0 8 * * 0,6");
    if (r.ok) expect(describeCron(r.value.fields)).toBe("At 08:00, Saturday and Sunday");
  });

  it("describes months and day-of-month", () => {
    const r = parseCron("0 0 1 JAN *");
    if (r.ok) expect(describeCron(r.value.fields)).toBe("At 00:00, on day 1 of the month, in January");
  });
});
