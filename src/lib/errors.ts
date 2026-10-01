import { ZodError } from "zod";
import type { CronIssue } from "@/types/api";

export type ApiErrorCode =
  | "MALFORMED_REQUEST"
  | "PAYLOAD_TOO_LARGE"
  | "UNAUTHORIZED"
  | "INSUFFICIENT_SCOPE"
  | "UNPARSEABLE_TEXT"
  | "INVALID_CRON"
  | "INVALID_TIMEZONE"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    message: string,
    readonly issues?: CronIssue[],
  ) {
    super(message);
  }

  body(requestId: string) {
    return {
      error: this.code,
      message: this.message,
      ...(this.issues ? { errors: this.issues } : {}),
      meta: { request_id: requestId },
    };
  }
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (err instanceof ZodError) {
    const first = err.issues[0];
    const where = first?.path?.length ? `${first.path.join(".")}: ` : "";
    return new ApiError(
      400,
      "MALFORMED_REQUEST",
      `${where}${first?.message ?? "Invalid request body."}`,
    );
  }
  if (err instanceof Error && err.message.startsWith("INVALID_CRON")) {
    return new ApiError(422, "INVALID_CRON", "The cron expression is invalid.");
  }
  // eslint-disable-next-line no-console
  console.error("[api] unhandled error:", err);
  return new ApiError(500, "INTERNAL_ERROR", "Something went wrong on our side.");
}
