import { describe, expect, it } from "vitest";
import { textToCron } from "@/core/nl";
import { fieldsToString } from "@/core/cron/fields";

function cron(text: string): string {
  const result = textToCron(text);
  if (!result) throw new Error(`expected "${text}" to parse`);
  return fieldsToString(result.fields);
}

describe("textToCron", () => {
  it("parses weekday + 12h time", () => {
    expect(cron("Every weekday at 9am")).toBe("0 9 * * 1-5");
  });

  it("parses a named day + 12h time", () => {
    expect(cron("every Monday at 9am")).toBe("0 9 * * 1");
    expect(cron("Every Sunday at 10:30 AM")).toBe("30 10 * * 0");
  });

  it("parses multiple days", () => {
    expect(cron("Monday and Thursday at 3pm")).toBe("0 15 * * 1,4");
  });

  it("parses weekends", () => {
    expect(cron("Weekends at noon")).toBe("0 12 * * 0,6");
  });

  it("parses pm conversion", () => {
    expect(cron("Daily at 11pm")).toBe("0 23 * * *");
  });

  it("parses midnight and noon", () => {
    expect(cron("Daily at midnight")).toBe("0 0 * * *");
    expect(cron("Daily at noon")).toBe("0 12 * * *");
  });

  it("parses every N minutes", () => {
    expect(cron("Every 15 minutes")).toBe("*/15 * * * *");
    expect(cron("every 5 minutes on weekdays")).toBe("*/5 * * * 1-5");
  });

  it("parses every N minutes inside a window", () => {
    expect(cron("Every 15 minutes between 9 and 17 on weekdays")).toBe("*/15 9-17 * * 1-5");
    expect(cron("every 30 minutes from 9am to 5pm")).toBe("*/30 9-17 * * *");
  });

  it("parses hourly and every N hours", () => {
    expect(cron("Hourly")).toBe("0 * * * *");
    expect(cron("Every 2 hours")).toBe("0 */2 * * *");
  });

  it("parses every minute", () => {
    expect(cron("Run every minute")).toBe("* * * * *");
  });

  it("defaults day mention without time to midnight with a warning", () => {
    const result = textToCron("Every Monday");
    expect(result).not.toBeNull();
    expect(fieldsToString(result!.fields)).toBe("0 0 * * 1");
    expect(result!.warnings.map((w) => w.code)).toContain("NO_TIME_SPECIFIED");
  });

  it("returns null for unrecognizable text", () => {
    expect(textToCron("hello world")).toBeNull();
    expect(textToCron("")).toBeNull();
  });
});
