import { withAuth, readJsonBody, parseBody, optionsResponse } from "@/lib/request";
import { validateSchema } from "@/schemas";
import { parseCron } from "@/core/cron/parse";
import { describeCron } from "@/core/cron/describe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = withAuth("/v1/validate", async (req, ctx) => {
  const body = parseBody(validateSchema, await readJsonBody(req));
  const parsed = parseCron(body.cron);

  if (!parsed.ok) {
    return {
      status: 200,
      body: {
        valid: false,
        cron: body.cron,
        errors: parsed.errors,
        meta: { request_id: ctx.requestId, version: "1.0" },
      },
    };
  }

  return {
    status: 200,
    body: {
      valid: true,
      cron: parsed.value.canonical,
      explanation: describeCron(parsed.value.fields),
      warnings: parsed.value.warnings,
      meta: { request_id: ctx.requestId, version: "1.0" },
    },
  };
});
export const OPTIONS = () => optionsResponse();

