import { withAuth, optionsResponse } from "@/lib/request";
import { listTimezones } from "@/core/cron/timezones";

export const runtime = "nodejs";

export const GET = withAuth("/v1/timezones", async (_req, ctx) => {
  const timezones = listTimezones();
  return {
    body: {
      count: timezones.length,
      timezones,
      meta: { request_id: ctx.requestId, version: "1.0" },
    },
  };
});
export const OPTIONS = () => optionsResponse();

