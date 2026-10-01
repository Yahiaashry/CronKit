import { ZodError, type ZodType } from "zod";
import { ApiError, toApiError } from "@/lib/errors";
import {
  authenticate,
  logUsage,
  newRequestId,
  rateLimitHeaders,
  type AuthContext,
} from "@/lib/auth";

interface HandlerResult {
  status?: number;
  body: unknown;
}

type Handler = (req: Request, ctx: AuthContext) => Promise<HandlerResult>;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Request-Id, x-api-key",
};

export const jsonHeaders = (): Record<string, string> => ({
  "Content-Type": "application/json",
  ...CORS,
});

/** Parse the JSON body, returning null when absent. 400 on malformed JSON. */
export async function readJsonBody(req: Request): Promise<unknown> {
  const text = await req.text();
  if (!text.trim()) return null;
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(400, "MALFORMED_REQUEST", "Request body is not valid JSON.");
  }
}

/** Validate a body against a Zod schema (missing required fields → 400). */
export function parseBody<T>(schema: ZodType<T>, body: unknown): T {
  try {
    return schema.parse(body);
  } catch (err) {
    if (err instanceof ZodError) {
      const first = err.issues[0];
      const where = first?.path?.length ? `${first.path.join(".")}: ` : "";
      throw new ApiError(400, "MALFORMED_REQUEST", `${where}${first?.message ?? "Invalid request body."}`);
    }
    throw err;
  }
}

/**
 * Wraps a route handler with authentication, usage logging, error mapping,
 * and rate-limit headers. Endpoint is the logical path, e.g. "/v1/parse".
 */
export function withAuth(endpoint: string, handler: Handler) {
  return async (req: Request): Promise<Response> => {
    let status = 500;
    let ctx: AuthContext | null = null;

    try {
      ctx = await authenticate(req);
      const result = await handler(req, ctx);
      status = result.status ?? 200;
      await logUsage(ctx, endpoint, status);
      return new Response(JSON.stringify(result.body), {
        status,
        headers: { ...jsonHeaders(), "X-Request-Id": ctx.requestId, ...rateLimitHeaders(ctx) },
      });
    } catch (err) {
      const apiErr = toApiError(err);
      status = apiErr.status;
      if (ctx) await logUsage(ctx, endpoint, status);
      const headers: Record<string, string> = ctx
        ? { ...jsonHeaders(), "X-Request-Id": ctx.requestId, ...rateLimitHeaders(ctx) }
        : { ...jsonHeaders(), "X-Request-Id": apiErr.body("x").meta.request_id };
      return new Response(JSON.stringify(apiErr.body(ctx?.requestId ?? newRequestId())), {
        status,
        headers,
      });
    }
  };
}

export function optionsResponse(): Response {
  return new Response(null, { status: 204, headers: jsonHeaders() });
}
