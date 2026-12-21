import { formatDay, shiftKey, weekStartKey, type DateKey, type WeekStart } from "./dates";

export interface HeatmapGrid {
  /** Columns of 7 days each; null cells fall outside the range. */
  weeks: (DateKey | null)[][];
  months: { col: number; label: string }[];
}

/** GitHub-style grid: one column per week, the week containing `to` on the right. */
export function buildGrid(from: DateKey, to: DateKey, weekStart: WeekStart): HeatmapGrid {
  const first = weekStartKey(from, weekStart);
  const weeks: (DateKey | null)[][] = [];
  let cursor = first;
  while (cursor <= to) {
    const week: (DateKey | null)[] = [];
    for (let i = 0; i < 7; i += 1) {
      week.push(cursor >= from && cursor <= to ? cursor : null);
      cursor = shiftKey(cursor, 1);
    }
    weeks.push(week);
  }

  const months: HeatmapGrid["months"] = [];
  weeks.forEach((week, col) => {
    const firstOfMonth = week.find((d) => d?.endsWith("-01"));
    const label = firstOfMonth ?? (col === 0 ? week.find(Boolean) : undefined);
    if (!label) return;
    const last = months.at(-1);
    if (last && col - last.col < 3) {
      // keep the newer month when labels would overlap at the start
      if (col <= 2) months.pop();
      else return;
    }
    months.push({ col, label: formatDay(label, "MMM") });
  });

  return { weeks, months };
}
