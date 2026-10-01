import {
  canonicalizeField,
  CRON_FIELD_NAMES,
  splitCron,
  type CronFields,
  type CronFieldName,
} from "./fields";
import type { CronIssue, Warning } from "@/types/api";

export interface ParsedCron {
  fields: CronFields;
  canonical: string;
  warnings: Warning[];
}

/**
 * Validate a cron expression field by field. Returns structured issues
 * for invalid fields, plus semantic warnings for valid-but-surprising ones.
 */
export function parseCron(cron: string): { ok: true; value: ParsedCron } | { ok: false; errors: CronIssue[] } {
  const fields = splitCron(cron);
  if (!fields) {
    return {
      ok: false,
      errors: [
        {
          field: "expression",
          message:
            "A cron expression must have exactly 5 space-separated fields: minute, hour, day_of_month, month, day_of_week.",
        },
      ],
    };
  }

  const errors: CronIssue[] = [];
  const canonical: string[] = [];

  for (const name of CRON_FIELD_NAMES) {
    const raw = fields[fieldKey(name)];
    const canonicalized = canonicalizeField(raw, name);
    if (canonicalized === null) {
      errors.push({ field: name, message: fieldErrorMessage(name, raw) });
      canonical.push(raw);
    } else {
      canonical.push(canonicalized);
    }
  }

  if (errors.length > 0) return { ok: false, errors };

  const canonicalFields: CronFields = {
    minute: canonical[0],
    hour: canonical[1],
    dom: canonical[2],
    month: canonical[3],
    dow: canonical[4],
  };

  return { ok: true, value: { fields: canonicalFields, canonical: canonical.join(" "), warnings: semanticWarnings(canonicalFields) } };
}

function fieldKey(name: CronFieldName): keyof CronFields {
  switch (name) {
    case "minute": return "minute";
    case "hour": return "hour";
    case "day_of_month": return "dom";
    case "month": return "month";
    case "day_of_week": return "dow";
  }
}

function fieldErrorMessage(name: CronFieldName, raw: string): string {
  switch (name) {
    case "minute":
      return `Invalid value "${raw}" for minute. Allowed: 0-59 or *`;
    case "hour":
      return `Invalid value "${raw}" for hour. Allowed: 0-23 or *`;
    case "day_of_month":
      return `Invalid value "${raw}" for day of month. Allowed: 1-31 or *`;
    case "month":
      return `Invalid value "${raw}" for month. Allowed: 1-12 or JAN-DEC`;
    case "day_of_week":
      return `Invalid value "${raw}" for day of week. Allowed: 0-7 or SUN-SAT`;
  }
}

function semanticWarnings(f: CronFields): Warning[] {
  const warnings: Warning[] = [];
  if (f.dom !== "*" && f.dow !== "*") {
    warnings.push({
      code: "DOM_AND_DOW_RESTRICTED",
      message:
        "Both day-of-month and day-of-week are restricted. Standard cron runs the schedule when EITHER matches, not both.",
    });
  }
  return warnings;
}
