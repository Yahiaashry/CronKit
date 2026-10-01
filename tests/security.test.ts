import { describe, expect, it } from "vitest";
import { readJsonBody, parseBody, jsonHeaders } from "@/lib/request";
import { nextSchema } from "@/schemas";
import { canonicalizeField } from "@/core/cron/fields";
import { nextRuns } from "@/core/cron/nextRuns";
import { describeCron } from "@/core/cron/describe";
import { parseCron } from "@/core/cron/parse";
import { ApiError } from "@/lib/errors";

async function statusOf(fn: () => unknown | Promise<unknown>): Promise<number> {
  try {
    await fn();
    return 200;
  } catch (err) {
    if (err instanceof ApiError) return err.status;
    throw err;
  }
}

describe("SEC-1: request body size is capped (memory-exhaustion DoS)", () => {
  it("rejects a body larger than 64KB with 413", async () => {
    const big = JSON.stringify({ text: "x".repeat(200 * 1024) });
    const req = new Request("http://localhost/api/v1/parse", {
      method: "POST",
      body: big,
      headers: { "content-type": "application/json" },
    });
    expect(await statusOf(() => readJsonBody(req))).toBe(413);
  });

  it("accepts a normal-size body", async () => {
    const req = new Request("http://localhost/api/v1/parse", {
      method: "POST",
      body: JSON.stringify({ text: "every day at 9am" }),
      headers: { "content-type": "application/json" },
    });
    const body = (await readJsonBody(req)) as { text: string };
    expect(body.text).toBe("every day at 9am");
  });
});

describe("SEC-2: timezone and start_from are length-bounded", () => {
  it("rejects an oversized timezone before it can be reflected in errors", async () => {
    expect(await statusOf(() => parseBody(nextSchema, { cron: "0 0 * * *", timezone: "X".repeat(1000) }))).toBe(400);
  });

  it("rejects an oversized start_from", async () => {
    expect(await statusOf(() => parseBody(nextSchema, { cron: "0 0 * * *", start_from: "9".repeat(500) }))).toBe(400);
  });

  it("accepts normal values", () => {
    expect(() => parseBody(nextSchema, { cron: "0 0 * * *", timezone: "Africa/Cairo", start_from: "2026-10-01T00:00:00Z" })).not.toThrow();
  });
});

describe("SEC-3: cron field expansion is bounded", () => {
  it("rejects a field list with more than 64 values", () => {
    const huge = Array.from({ length: 70 }, (_, i) => i).join(",");
    expect(canonicalizeField(huge, "minute")).toBeNull();
  });

  it("still accepts legitimate fields", () => {
    expect(canonicalizeField("0-59", "minute")).toBe("0-59");
    expect(canonicalizeField("*/15", "minute")).toBe("*/15");
    expect(canonicalizeField("1-5", "day_of_week")).toBe("1-5");
  });

  it("nextRuns fails fast on never-matching schedules", () => {
    // cron-parser rejects Feb 30 outright; withAuth maps this message to 422 INVALID_CRON
    expect(() => nextRuns("0 0 30 2 *", { startFrom: "2026-01-01T00:00:00Z" })).toThrow(/INVALID_CRON/);
  });
});

describe("SEC-4: API responses set X-Content-Type-Options", () => {
  it("jsonHeaders includes nosniff", () => {
    expect(jsonHeaders()["X-Content-Type-Options"]).toBe("nosniff");
  });
});

describe("R2: describer covers hour ranges with fixed minutes", () => {
  it("does not fall back to the raw cron string", () => {
    const r = parseCron("0 9-17 * * *");
    if (r.ok) {
      const text = describeCron(r.value.fields);
      expect(text).not.toContain("0 9-17");
      expect(text).toMatch(/between 09:00 and 17:59/);
    }
  });
});

describe("R3: offset-less start_from is interpreted as UTC", () => {
  it("yields the same schedule regardless of server timezone", () => {
    // 00:30 interpreted as UTC on Oct 2 → next midnight is Oct 3
    const runs = nextRuns("0 0 * * *", { startFrom: "2026-10-02T00:30:00" });
    expect(runs[0]).toBe("2026-10-03T00:00:00+00:00");
  });
});
