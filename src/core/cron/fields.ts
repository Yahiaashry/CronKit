export interface CronFields {
  minute: string;
  hour: string;
  dom: string; // day of month
  month: string;
  dow: string; // day of week
}

export const CRON_FIELD_NAMES = ["minute", "hour", "day_of_month", "month", "day_of_week"] as const;
export type CronFieldName = (typeof CRON_FIELD_NAMES)[number];

export const RANGES: Record<CronFieldName, [number, number]> = {
  minute: [0, 59],
  hour: [0, 23],
  day_of_month: [1, 31],
  month: [1, 12],
  day_of_week: [0, 7],
};

export const MONTH_NAMES = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];
export const MONTH_ABBRS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

export const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
export const DAY_ABBRS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

/** Split a cron string into its 5 raw fields, or null if malformed. */
export function splitCron(cron: string): CronFields | null {
  const parts = cron.trim().split(/\s+/);
  if (parts.length !== 5 || parts.some((p) => p.length === 0)) return null;
  return { minute: parts[0], hour: parts[1], dom: parts[2], month: parts[3], dow: parts[4] };
}

export function fieldsToString(f: CronFields): string {
  return `${f.minute} ${f.hour} ${f.dom} ${f.month} ${f.dow}`;
}

export function isWildcard(value: string): boolean {
  return value === "*";
}

function resolveToken(token: string, field: CronFieldName): number | null {
  const t = token.toLowerCase();
  if (/^\d+$/.test(t)) return parseInt(t, 10);
  if (field === "month") {
    const i = MONTH_NAMES.findIndex((m) => m.startsWith(t.slice(0, 3)));
    if (i >= 0) return i + 1;
  }
  if (field === "day_of_week") {
    const i = DAY_NAMES.findIndex((d) => d.startsWith(t.slice(0, 3)));
    if (i >= 0) return i; // 0 = Sunday
  }
  return null;
}

/**
 * Canonicalize a single field: names → numbers, ranges/steps/lists validated.
 * Returns null when the field is invalid.
 */
export function canonicalizeField(raw: string, field: CronFieldName): string | null {
  const [min, max] = RANGES[field];

  if (raw === "*" || raw === "?") return "*";

  const parts = raw.split(",");
  const out: string[] = [];

  for (const part of parts) {
    const [baseRaw, stepRaw] = part.toLowerCase().split("/");

    let base: string;
    if (baseRaw === "*") {
      base = "*";
    } else if (baseRaw.includes("-")) {
      const [aRaw, bRaw] = baseRaw.split("-");
      const a = resolveToken(aRaw, field);
      const b = resolveToken(bRaw, field);
      if (a === null || b === null) return null;
      if (a < min || a > max || b < min || b > max || a > b) return null;
      // day_of_week: 7 == 0 (Sunday), normalize to a canonical list
      if (field === "day_of_week" && b === 7 && a !== 0) {
        const days: number[] = [];
        for (let v = a; v <= 6; v++) days.push(v);
        days.push(0);
        out.push(renderList(days, field));
        continue;
      }
      base = `${a}-${b}`;
    } else {
      const v = resolveToken(baseRaw, field);
      if (v === null || v < min || v > max) return null;
      // day_of_week: 7 == 0
      base = field === "day_of_week" && v === 7 ? "0" : String(v);
    }

    if (stepRaw !== undefined) {
      const step = parseInt(stepRaw, 10);
      if (!/^\d+$/.test(stepRaw) || step < 1 || step > max) return null;
      out.push(`${base}/${step}`);
    } else {
      out.push(base);
    }
  }

  // "*" mixed with anything else is just "*"
  if (out.includes("*")) return out.length === 1 ? "*" : null;
  return out.join(",");
}

function renderList(days: number[], field: CronFieldName): string {
  if (field !== "day_of_week") return days.join(",");
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  // contiguous run → range
  const contiguous = sorted.every((v, i) => i === 0 || v === sorted[i - 1] + 1);
  return contiguous ? `${sorted[0]}-${sorted[sorted.length - 1]}` : sorted.join(",");
}

/** All concrete numbers a field matches (used by the NL parser for checks). */
export function fieldMatchesEverything(value: string): boolean {
  return value === "*";
}
