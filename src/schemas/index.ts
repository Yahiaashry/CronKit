import { z } from "zod";

// Length bounds keep error reflections and parser inputs small (longest IANA zone is ~45 chars)
const timezoneField = z.string().trim().min(1).max(100).optional();

export const parseSchema = z.object({
  text: z.string().trim().min(1, "text is required").max(500),
  timezone: timezoneField,
  locale: z.enum(["en", "ar"]).optional(),
});

export const describeSchema = z.object({
  cron: z.string().trim().min(1, "cron is required").max(200),
  timezone: timezoneField,
});

export const nextSchema = z.object({
  cron: z.string().trim().min(1, "cron is required").max(200),
  timezone: timezoneField,
  count: z.number().int().min(1).max(100).optional(),
  start_from: z.string().trim().min(1).max(64).optional(),
});

export const validateSchema = z.object({
  cron: z.string().trim().min(1, "cron is required").max(200),
});
