import { DAY_NAMES, MONTH_NAMES, type CronFields } from "./fields";

/**
 * Produce a plain-English explanation of a (already canonical) cron expression.
 * Mirrors the wording in the API docs, e.g.
 *   "0 9 * * 1-5"        → "At 09:00, Monday through Friday"
 *   every 15 min, 9-17, Mon-Fri → "Every 15 minutes, between 09:00 and 17:59, Monday through Friday"
 */
export function describeCron(f: CronFields): string {
  const time = describeTime(f);
  const days = describeDays(f.dow);
  const dom = describeDom(f.dom);
  const months = describeMonths(f.month);

  return [time, dom, months, days].filter(Boolean).join(", ");
}

function describeTime(f: CronFields): string {
  const minuteStep = f.minute.startsWith("*/") ? parseInt(f.minute.slice(2), 10) : null;
  const hourStep = f.hour.startsWith("*/") ? parseInt(f.hour.slice(2), 10) : null;

  // Every N minutes, any hour
  if (minuteStep !== null && f.hour === "*") return `Every ${minuteStep} minutes`;

  // Every N minutes inside an hour window: "*/15 9-17 * * *"
  if (minuteStep !== null && isHourRange(f.hour)) {
    const [a, b] = f.hour.split("-").map(Number);
    return `Every ${minuteStep} minutes, between ${clock(a, 0)} and ${clock(b, 59)}`;
  }

  // Every minute inside an hour window: "* 9-17 * * *"
  if (f.minute === "*" && isHourRange(f.hour)) {
    const [a, b] = f.hour.split("-").map(Number);
    return `Every minute, between ${clock(a, 0)} and ${clock(b, 59)}`;
  }

  // Fixed minutes inside an hour range: "0 9-17 * * *"
  if (isHourRange(f.hour) && f.minute !== "*") {
    const [a, b] = f.hour.split("-").map(Number);
    return `At minute ${f.minute}, between ${clock(a, 0)} and ${clock(b, 59)}`;
  }

  // Every N hours: "0 */2 * * *"
  if (hourStep !== null && f.minute !== "*") {
    return `At minute ${f.minute} of every ${hourStep} hours`;
  }

  // Every minute around the clock: "* * * * *"
  if (f.minute === "*" && f.hour === "*") return "Every minute";

  // Every minute during specific hours: "0 9 * * *" handles below; "* 9 * * *"
  if (f.minute === "*") {
    return `Every minute during hour ${hoursLabel(f.hour)}`;
  }

  // Specific minute(s) + specific hour(s): "0 9 * * *" → "At 09:00"
  const times = crossProduct(f.minute, f.hour);
  if (times) return `At ${times}`;

  return `${f.minute} ${f.hour} * * ${f.dom} ${f.month} ${f.dow}`.trim();
}

function crossProduct(minutes: string, hours: string): string | null {
  if (!/^[\d,]+$/.test(minutes) || !/^[\d,]+$/.test(hours)) return null;
  const m = minutes.split(",").map(Number);
  const h = hours.split(",").map(Number);
  const times: string[] = [];
  for (const hh of h) for (const mm of m) times.push(clock(hh, mm));
  if (times.length > 6) return `${times.slice(0, 6).join(", ")} and more`;
  return times.join(", ");
}

function isHourRange(h: string): boolean {
  return /^\d{1,2}-\d{1,2}$/.test(h);
}

function clock(h: number, m: number): string {
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function hoursLabel(hours: string): string {
  return hours
    .split(",")
    .map((h) => (h.includes("-") ? h : `${h}:00`))
    .join(", ");
}

function describeDays(dow: string): string {
  if (dow === "*") return "";
  if (dow === "1-5") return "Monday through Friday";
  if (dow === "0,6" || dow === "6,0") return "Saturday and Sunday";
  return `on ${dow.split(",").map(dayLabel).join(", ")}`;
}

function dayLabel(v: string): string {
  if (v.includes("-")) {
    const [a, b] = v.split("-").map(Number);
    return `${cap(DAY_NAMES[a % 7])} through ${cap(DAY_NAMES[b % 7])}`;
  }
  return cap(DAY_NAMES[Number(v) % 7]);
}

function describeDom(dom: string): string {
  if (dom === "*") return "";
  if (/^\d+$/.test(dom)) return `on day ${dom} of the month`;
  return `on day ${dom} of the month`;
}

function describeMonths(month: string): string {
  if (month === "*") return "";
  return `in ${month
    .split(",")
    .map((m) => cap(MONTH_NAMES[Number(m) - 1] ?? m))
    .join(", ")}`;
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
