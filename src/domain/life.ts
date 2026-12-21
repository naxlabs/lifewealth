import { addDays, addMonths, addYears, differenceInCalendarDays, differenceInMonths, differenceInYears } from "date-fns";
import { fromDateKey, toDateKey, type DateKey } from "./dates";

/**
 * "Your life in weeks / months / years" (after Tim Urban's life calendar).
 * Weeks: one row per year of age, 52 boxes, each box starting on the birthday
 * plus 7-day steps (the extra 1–2 days at the end of a year belong to week 52).
 */
export type LifeUnit = "weeks" | "months" | "years";

export const DEFAULT_LIFE_YEARS = 90;
export const MAX_LIFE_YEARS = 120;

export interface LifeLayout {
  rows: number;
  cols: number;
  total: number;
}

/**
 * Grid shape. Weeks: one row per year of age (52 boxes). Months: two years per
 * row (24 boxes) so a whole life fits a phone screen and an A4 page. Years: rows of 10.
 */
export function lifeLayout(unit: LifeUnit, lifeYears: number): LifeLayout {
  if (unit === "weeks") return { rows: lifeYears, cols: 52, total: lifeYears * 52 };
  if (unit === "months") return { rows: Math.ceil(lifeYears / 2), cols: 24, total: lifeYears * 12 };
  return { rows: Math.ceil(lifeYears / 10), cols: 10, total: lifeYears };
}

/** Row and column of a box in the grid. */
export function boxPosition(unit: LifeUnit, index: number): { row: number; col: number } {
  if (unit === "weeks") return { row: Math.floor(index / 52), col: index % 52 };
  if (unit === "months") return { row: Math.floor(index / 24), col: index % 24 };
  return { row: Math.floor(index / 10), col: index % 10 };
}

/** Age (in whole years) at the start of a grid row, for the row labels. */
export function rowAge(unit: LifeUnit, row: number): number {
  if (unit === "weeks") return row;
  if (unit === "months") return row * 2;
  return row * 10;
}

/**
 * Whole units elapsed, defined by the same addYears/addMonths used for box
 * ranges, so 29 February and 31st-of-month birthdays stay consistent.
 */
function elapsed(b: Date, d: Date, unit: "years" | "months"): number {
  const add = unit === "years" ? addYears : addMonths;
  let n = unit === "years" ? differenceInYears(d, b) : differenceInMonths(d, b);
  while (n > 0 && add(b, n) > d) n -= 1;
  while (add(b, n + 1) <= d) n += 1;
  return n;
}

/** Index of the box that contains `date`; -1 before birth. May exceed the total after the expected lifespan. */
export function boxIndex(unit: LifeUnit, birth: DateKey, date: DateKey): number {
  const b = fromDateKey(birth);
  const d = fromDateKey(date);
  if (d < b) return -1;
  const age = elapsed(b, d, "years");
  if (unit === "years") return age;
  if (unit === "months") return elapsed(b, d, "months");
  const days = differenceInCalendarDays(d, addYears(b, age));
  return age * 52 + Math.min(51, Math.floor(days / 7));
}

/** First and last day covered by a box. */
export function boxRange(unit: LifeUnit, birth: DateKey, index: number): { from: DateKey; to: DateKey } {
  const b = fromDateKey(birth);
  if (unit === "years") {
    return { from: toDateKey(addYears(b, index)), to: toDateKey(addDays(addYears(b, index + 1), -1)) };
  }
  if (unit === "months") {
    return { from: toDateKey(addMonths(b, index)), to: toDateKey(addDays(addMonths(b, index + 1), -1)) };
  }
  const row = Math.floor(index / 52);
  const col = index % 52;
  const yearStart = addYears(b, row);
  const from = addDays(yearStart, col * 7);
  const to = col === 51 ? addDays(addYears(b, row + 1), -1) : addDays(from, 6);
  return { from: toDateKey(from), to: toDateKey(to) };
}

export interface LifeStats {
  ageYears: number;
  /** Box that contains today (-1 before birth). */
  current: number;
  /** Boxes fully lived (before the current one). */
  lived: number;
  /** Boxes still ahead, including the current one, within the expected lifespan. */
  remaining: number;
  total: number;
  /** Share of the expected lifespan already lived, 0..100, one decimal. */
  percent: number;
  daysLived: number;
}

export function lifeStats(unit: LifeUnit, birth: DateKey, lifeYears: number, today: DateKey): LifeStats {
  const { total } = lifeLayout(unit, lifeYears);
  const b = fromDateKey(birth);
  const t = fromDateKey(today);
  const current = boxIndex(unit, birth, today);
  const daysLived = Math.max(0, differenceInCalendarDays(t, b));
  const lifespanDays = differenceInCalendarDays(addYears(b, lifeYears), b);
  const percent = Math.min(100, Math.round((daysLived / lifespanDays) * 1000) / 10);
  const lived = Math.min(total, Math.max(0, current));
  return {
    ageYears: t < b ? 0 : elapsed(b, t, "years"),
    current,
    lived,
    remaining: Math.max(0, total - lived),
    total,
    percent,
    daysLived,
  };
}

/** Average of the given day scores per box, for colouring tracked weeks, months or years. */
export function boxAverages(
  unit: LifeUnit,
  birth: DateKey,
  days: readonly { date: DateKey; score: number | undefined }[],
): Map<number, { avg: number; days: number }> {
  const sums = new Map<number, { sum: number; days: number }>();
  for (const { date, score } of days) {
    if (score === undefined) continue;
    const i = boxIndex(unit, birth, date);
    if (i < 0) continue;
    const s = sums.get(i) ?? { sum: 0, days: 0 };
    s.sum += score;
    s.days += 1;
    sums.set(i, s);
  }
  const result = new Map<number, { avg: number; days: number }>();
  for (const [i, s] of sums) result.set(i, { avg: Math.round((s.sum / s.days) * 10) / 10, days: s.days });
  return result;
}

export interface BoxShade {
  /** Average score that sets the box colour. */
  avg: number;
  /** Tracked days in the box (0 when only rated). */
  days: number;
  /** True when the colour comes from your own rating of the period. */
  rated: boolean;
}

/**
 * Colour data per box: your own rating of the period when it has scores,
 * otherwise the average of the days you tracked in it.
 */
export function boxShades(
  unit: LifeUnit,
  birth: DateKey,
  days: readonly { date: DateKey; score: number | undefined }[],
  periods: readonly { unit: LifeUnit; from: DateKey; scores: Partial<Record<string, { value: number }>> }[],
): Map<number, BoxShade> {
  const shades = new Map<number, BoxShade>();
  for (const [i, t] of boxAverages(unit, birth, days)) shades.set(i, { ...t, rated: false });
  for (const period of periods) {
    if (period.unit !== unit) continue;
    const values = Object.values(period.scores)
      .map((s) => s?.value)
      .filter((v): v is number => v !== undefined);
    if (values.length === 0) continue;
    const i = boxIndex(unit, birth, period.from);
    if (i < 0) continue;
    const avg = Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;
    shades.set(i, { avg, days: shades.get(i)?.days ?? 0, rated: true });
  }
  return shades;
}
