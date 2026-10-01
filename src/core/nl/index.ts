import type { CronFields } from "@/core/cron/fields";
import type { Warning } from "@/types/api";

export interface TextParseResult {
  fields: CronFields;
  warnings: Warning[];
}

const DAY_WORDS: Record<string, number> = {
  sunday: 0, sun: 0,
  monday: 1, mon: 1,
  tuesday: 2, tue: 2, tues: 2,
  wednesday: 3, wed: 3,
  thursday: 4, thu: 4, thurs: 4,
  friday: 5, fri: 5,
  saturday: 6, sat: 6,
};

/**
 * Convert a plain-English schedule into cron fields.
 * Deterministic rule-based parser — no external calls.
 * Returns null when nothing in the text is recognized.
 */
export function textToCron(text: string): TextParseResult | null {
  const t = ` ${text.toLowerCase().replace(/\s+/g, " ").trim()} `;
  const warnings: Warning[] = [];

  // ---- days of week ----
  let dow = "*";
  const mentionedDays: number[] = [];
  for (const [word, num] of Object.entries(DAY_WORDS)) {
    const re = new RegExp(`\\b${word}\\b`, "g");
    if (re.test(t)) {
      mentionedDays.push(num);
    }
  }
  const dedupedDays = [...new Set(mentionedDays)];

  if (/\b(weekday|weekdays|business day|business days)\b/.test(t)) {
    dow = "1-5";
  } else if (/\b(weekend|weekends)\b/.test(t)) {
    dow = "0,6";
  } else if (/\b(every ?day|daily|each day)\b/.test(t) || (/\bevery\b/.test(t) && dedupedDays.length === 0)) {
    dow = "*";
  } else if (dedupedDays.length > 0) {
    dow = dedupedDays.sort((a, b) => a - b).join(",");
  }

  // ---- time of day ----
  let hour: number | null = null;
  let minute = 0;

  const hhmm = t.match(/\b(\d{1,2}):(\d{2})\s*(am|pm)?\b/);
  const ampm = t.match(/\b(\d{1,2})\s*(am|pm)\b/);
  if (/\bnoon\b/.test(t)) {
    hour = 12;
    minute = 0;
  } else if (/\bmidnight\b/.test(t)) {
    hour = 0;
    minute = 0;
  } else if (hhmm) {
    hour = parseInt(hhmm[1], 10);
    minute = parseInt(hhmm[2], 10);
    if (hhmm[3] === "pm" && hour < 12) hour += 12;
    if (hhmm[3] === "am" && hour === 12) hour = 0;
  } else if (ampm) {
    hour = parseInt(ampm[1], 10);
    if (ampm[2] === "pm" && hour < 12) hour += 12;
    if (ampm[2] === "am" && hour === 12) hour = 0;
  }

  // ---- intervals ----
  const everyNMinutes = t.match(/\bevery (\d{1,3}) ?minutes?\b/);
  const everyMinute = /\bevery minute\b/.test(t);
  const everyNHours = t.match(/\bevery (\d{1,2}) ?hours?\b/);
  const hourly = /\b(hourly|every hour)\b/.test(t);

  // optional hour window: "between 9 and 5", "from 9am to 5pm", "9-17"
  const window = t.match(/\b(?:between|from) (\d{1,2})(?::(\d{2}))?\s*(am|pm)? (?:and|to|-|until) (\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/);
  let windowField: string | null = null;
  if (window) {
    let a = parseInt(window[1], 10);
    let b = parseInt(window[4], 10);
    if (window[3] === "pm" && a < 12) a += 12;
    if (window[6] === "pm" && b < 12) b += 12;
    if (window[3] === "am" && a === 12) a = 0;
    if (window[6] === "am" && b === 12) b = 0;
    if (a <= b && a >= 0 && b <= 23) windowField = `${a}-${b}`;
  }

  const dom = "*";
  const month = "*";

  // 1) "every N minutes" (optionally inside a window / on days)
  if (everyNMinutes) {
    const n = parseInt(everyNMinutes[1], 10);
    if (n >= 1 && n <= 59) {
      return {
        fields: { minute: `*/${n}`, hour: windowField ?? "*", dom, month, dow },
        warnings,
      };
    }
  }
  if (everyMinute && windowField === null) {
    return { fields: { minute: "*", hour: "*", dom, month, dow }, warnings };
  }

  // 2) hourly / every N hours
  if (hourly) {
    return { fields: { minute: "0", hour: "*", dom, month, dow }, warnings };
  }
  if (everyNHours) {
    const n = parseInt(everyNHours[1], 10);
    if (n >= 1 && n <= 23) {
      return { fields: { minute: "0", hour: `*/${n}`, dom, month, dow }, warnings };
    }
  }

  // 3) a specific time of day
  if (hour !== null && minute >= 0 && minute <= 59 && hour <= 23) {
    return { fields: { minute: String(minute), hour: String(hour), dom, month, dow }, warnings };
  }

  // 4) a day mention with no time — default to midnight with a warning
  if (dow !== "*") {
    warnings.push({
      code: "NO_TIME_SPECIFIED",
      message: "No time of day was found in the text; defaulted to midnight (00:00).",
    });
    return { fields: { minute: "0", hour: "0", dom, month, dow }, warnings };
  }

  return null;
}
