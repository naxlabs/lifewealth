import { shiftKey, type DateKey } from "./dates";

/**
 * Days in a row ending today. Today still counts as "in progress": if today is
 * not in the set yet, the streak is counted up to yesterday, so an evening
 * check-in never shows a broken streak in the morning.
 */
export function currentStreak(days: ReadonlySet<DateKey>, today: DateKey): number {
  let cursor = days.has(today) ? today : shiftKey(today, -1);
  let count = 0;
  while (days.has(cursor)) {
    count += 1;
    cursor = shiftKey(cursor, -1);
  }
  return count;
}

/** Longest run of consecutive days in the set. */
export function longestStreak(days: ReadonlySet<DateKey>): number {
  let best = 0;
  for (const day of days) {
    // Only start counting at the first day of a run.
    if (days.has(shiftKey(day, -1))) continue;
    let length = 1;
    let cursor = shiftKey(day, 1);
    while (days.has(cursor)) {
      length += 1;
      cursor = shiftKey(cursor, 1);
    }
    best = Math.max(best, length);
  }
  return best;
}
