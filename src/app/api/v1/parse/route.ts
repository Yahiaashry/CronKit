import { withAuth, readJsonBody, parseBody, optionsResponse } from "@/lib/request";
import { ApiError } from "@/lib/errors";
import { parseSchema } from "@/schemas";
import { textToCron } from "@/core/nl";
import { parseCron } from "@/core/cron/parse";
import { fieldsToString } from "@/core/cron/fields";
import { describeCron } from "@/core/cron/describe";
import { nextRuns } from "@/core/cron/nextRuns";
import { resolveTimezone } from "@/core/cron/timezones";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = withAuth("/v1/parse", async (req, ctx) => {
  const body = parseBody(parseSchema, await readJsonBody(req));
  const tz = resolveTimezone(body.timezone);
  const locale = body.locale ?? "en";

  const result = textToCron(body.text);
  if (!result) {
    throw new ApiError(
      422,
      "UNPARSEABLE_TEXT",
      "Could not understand the schedule. Try 'every Monday at 9am'.",
    );
  }

  const cron = fieldsToString(result.fields);
  const parsed = parseCron(cron);
  const warnings = [...result.warnings, ...(parsed.ok ? parsed.value.warnings : [])];

  return {
    body: {
      cron,
      timezone: tz,
      explanation: describeCron(result.fields),
      next_runs: nextRuns(cron, { timezone: tz, count: 3 }),
      warnings,
      meta: { request_id: ctx.requestId, version: "1.0" },
      ...(locale === "ar"
        ? { warning: { code: "LOCALE_NOT_SUPPORTED", message: "Arabic output is not supported yet; returning English." } }
        : {}),
    },
  };
});

export const OPTIONS = () => optionsResponse();
