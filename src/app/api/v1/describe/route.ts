import { withAuth, readJsonBody, parseBody, optionsResponse } from "@/lib/request";
import { ApiError } from "@/lib/errors";
import { describeSchema } from "@/schemas";
import { parseCron } from "@/core/cron/parse";
import { describeCron } from "@/core/cron/describe";
import { nextRuns } from "@/core/cron/nextRuns";
import { resolveTimezone } from "@/core/cron/timezones";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = withAuth("/v1/describe", async (req, ctx) => {
  const body = parseBody(describeSchema, await readJsonBody(req));
  const tz = resolveTimezone(body.timezone);

  const parsed = parseCron(body.cron);
  if (!parsed.ok) {
    throw new ApiError(422, "INVALID_CRON", "The cron expression is invalid.", parsed.errors);
  }

  const cron = parsed.value.canonical;
  return {
    body: {
      cron,
      timezone: tz,
      explanation: describeCron(parsed.value.fields),
      next_runs: nextRuns(cron, { timezone: tz, count: 2 }),
      warnings: parsed.value.warnings,
      meta: { request_id: ctx.requestId, version: "1.0" },
    },
  };
});

export const OPTIONS = () => optionsResponse();
