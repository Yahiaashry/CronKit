import { createHash, randomUUID } from "node:crypto";
import { getSupabase } from "@/lib/supabase";
import { ApiError } from "@/lib/errors";

export interface AuthContext {
  apiKeyId: string;
  keyPrefix: string;
  requestsUsed: number;
  requestsLimit: number;
  requestId: string;
}

/** Extract the raw key from `Authorization: Bearer ...` or `x-api-key`. */
export function extractKey(req: Request): string | null {
  const header = req.headers.get("authorization");
  if (header?.startsWith("Bearer ")) {
    const key = header.slice("Bearer ".length).trim();
    if (key) return key;
  }
  const apiKeyHeader = req.headers.get("x-api-key");
  if (apiKeyHeader?.trim()) return apiKeyHeader.trim();
  return null;
}

export function hashKey(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export function newRequestId(): string {
  return `req_${randomUUID().replace(/-/g, "").slice(0, 20)}`;
}

/** Look up the key owner and atomically reserve one request from its quota. */
export async function authenticate(req: Request): Promise<AuthContext> {
  const raw = extractKey(req);
  if (!raw) {
    throw new ApiError(
      401,
      "UNAUTHORIZED",
      "Missing API key. Send it as `Authorization: Bearer cron_live_...` or `x-api-key: cron_live_...`.",
    );
  }
  if (!raw.startsWith("cron_live_") && !raw.startsWith("cron_test_")) {
    throw new ApiError(401, "UNAUTHORIZED", "Invalid API key format.");
  }

  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("api_keys")
    .select("id, key_prefix, revoked_at, requests_used, requests_limit")
    .eq("key_hash", hashKey(raw))
    .single();

  if (error || !data) {
    throw new ApiError(401, "UNAUTHORIZED", "Invalid API key.");
  }
  if (data.revoked_at) {
    throw new ApiError(403, "INSUFFICIENT_SCOPE", "This API key has been revoked.");
  }
  const { data: reservation, error: reservationError } = await supabase.rpc("reserve_usage", {
    p_api_key_id: data.id,
  });
  if (reservationError) {
    throw reservationError;
  }
  const quota = Array.isArray(reservation) ? reservation[0] : reservation;
  if (!quota) {
    throw new ApiError(429, "RATE_LIMITED", "Monthly quota exceeded. Upgrade your plan to continue.");
  }

  return {
    apiKeyId: data.id,
    keyPrefix: data.key_prefix,
    requestsUsed: quota.requests_used,
    requestsLimit: quota.requests_limit,
    // Echo the caller's X-Request-Id (injected by middleware) when present.
    requestId: req.headers.get("x-request-id") ?? newRequestId(),
  };
}

/** Record the response status after quota reservation. */
export async function logUsage(ctx: AuthContext, endpoint: string, status: number): Promise<void> {
  const { error } = await getSupabase()
    .rpc("log_usage", {
      p_api_key_id: ctx.apiKeyId,
      p_endpoint: endpoint,
      p_status: status,
    });
  if (error) console.error("[usage] log failed:", error);
}

export function rateLimitHeaders(ctx: AuthContext): Record<string, string> {
  return {
    "X-RateLimit-Limit": String(ctx.requestsLimit),
    "X-RateLimit-Remaining": String(Math.max(0, ctx.requestsLimit - ctx.requestsUsed)),
    "X-RateLimit-Reset": String(monthEndEpochSeconds()),
  };
}

function monthEndEpochSeconds(): number {
  const now = new Date();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return Math.floor(end.getTime() / 1000);
}
