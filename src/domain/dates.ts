import {
  addDays,
  addMonths,
  addYears,
  differenceInCalendarDays,
  endOfMonth,
  endOfYear,
  format,
  parse,
  startOfMonth,
  startOfWeek,
  startOfYear,
} from "date-fns";

/** A local calendar day, 'YYYY-MM-DD'. Travelling never splits or merges days. */
export type DateKey = string;

const KEY_FORMAT = "yyyy-MM-dd";
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function toDateKey(date: Date): DateKey {
  return format(date, KEY_FORMAT);
}

export function fromDateKey(key: DateKey): Date {
  return parse(key, KEY_FORMAT, new Date(2000, 0, 1));
}

export function isDateKey(value: string): value is DateKey {
  if (!DATE_KEY_RE.test(value)) return false;
  const date = fromDateKey(value);
  return !Number.isNaN(date.getTime()) && toDateKey(date) === value;
}

export function todayKey(now: Date = new Date()): DateKey {
  return toDateKey(now);
}

export function shiftKey(key: DateKey, days: number): DateKey {
  return toDateKey(addDays(fromDateKey(key), days));
}

export function daysBetween(from: DateKey, to: DateKey): number {
  return differenceInCalendarDays(fromDateKey(to), fromDateKey(from));
}

/** Inclusive list of day keys from `from` to `to`. */
export function rangeKeys(from: DateKey, to: DateKey): DateKey[] {
  const count = daysBetween(from, to);
  if (count < 0) return [];
  return Array.from({ length: count + 1 }, (_, i) => shiftKey(from, i));
}

export type WeekStart = 0 | 1; // 0 = Sunday, 1 = Monday

export function weekStartKey(key: DateKey, weekStartsOn: WeekStart): DateKey {
  return toDateKey(startOfWeek(fromDateKey(key), { weekStartsOn }));
}

export function formatDay(key: DateKey, pattern = "EEE d MMM"): string {
  return format(fromDateKey(key), pattern);
}

export type PeriodKind = "week" | "month" | "year";

export interface Period {
  from: DateKey;
  to: DateKey;
  label: string;
}

/** The week, month or year `offset` periods before (negative) or after the one containing `today`. */
export function periodRange(kind: PeriodKind, today: DateKey, offset: number, weekStartsOn: WeekStart): Period {
  const anchor = fromDateKey(today);
  if (kind === "week") {
    const start = startOfWeek(addDays(anchor, offset * 7), { weekStartsOn });
    return { from: toDateKey(start), to: toDateKey(addDays(start, 6)), label: `Week of ${format(start, "d MMM yyyy")}` };
  }
  if (kind === "month") {
    const month = addMonths(anchor, offset);
    return { from: toDateKey(startOfMonth(month)), to: toDateKey(endOfMonth(month)), label: format(month, "MMMM yyyy") };
  }
  const year = addYears(anchor, offset);
  return { from: toDateKey(startOfYear(year)), to: toDateKey(endOfYear(year)), label: format(year, "yyyy") };
}
