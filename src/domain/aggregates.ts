import { DIMENSION_IDS, type DimensionId } from "./dimensions";
import type { DateKey } from "./dates";
import { isFulfilled, type Scores } from "./scoring";

export interface DayScores {
  date: DateKey;
  scores: Scores;
}

export type Averages = Partial<Record<DimensionId, number>>;

/** Average score per dimension over the given days (only logged values count), one decimal. */
export function periodAverages(days: readonly DayScores[], dims: readonly DimensionId[] = DIMENSION_IDS): Averages {
  const result: Averages = {};
  for (const id of dims) {
    const values = days.map((d) => d.scores[id]).filter((v): v is number => v !== undefined);
    if (values.length > 0) {
      result[id] = Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;
    }
  }
  return result;
}

export function fulfilledCount(
  days: readonly DayScores[],
  threshold: number,
  counted: readonly DimensionId[] = DIMENSION_IDS,
): number {
  return days.filter((d) => isFulfilled(d.scores, threshold, counted)).length;
}

/** Lowest average divided by highest average; 1 = perfectly balanced. Undefined with fewer than 2 values. */
export function balanceIndex(averages: Averages): number | undefined {
  const values = Object.values(averages).filter((v): v is number => v !== undefined);
  if (values.length < 2) return undefined;
  const max = Math.max(...values);
  if (max === 0) return 1;
  return Math.round((Math.min(...values) / max) * 100) / 100;
}

/** Change in points per dimension versus a previous period. */
export function changeVs(current: Averages, previous: Averages): Averages {
  const result: Averages = {};
  for (const id of DIMENSION_IDS) {
    const now = current[id];
    const before = previous[id];
    if (now !== undefined && before !== undefined) {
      result[id] = Math.round((now - before) * 10) / 10;
    }
  }
  return result;
}
