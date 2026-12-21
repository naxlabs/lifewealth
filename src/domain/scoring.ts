import { DIMENSION_IDS, type DimensionId } from "./dimensions";

export type Scores = Partial<Record<DimensionId, number>>;

export const DEFAULT_THRESHOLD = 50;

/** Average of the scores that are logged, one decimal. Undefined when nothing is logged. */
export function dayScore(scores: Scores, dims: readonly DimensionId[] = DIMENSION_IDS): number | undefined {
  const values = dims.map((d) => scores[d]).filter((v): v is number => v !== undefined);
  if (values.length === 0) return undefined;
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.round(avg * 10) / 10;
}

export interface DayStatus {
  fulfilled: boolean;
  /** Dimensions at or above the threshold. */
  met: number;
  /** Dimensions that count toward fulfilled. */
  total: number;
  /** Dimensions that count but are not scored yet. */
  missing: DimensionId[];
  /** Lowest scored dimension that counts, if any. */
  weakest?: { id: DimensionId; value: number };
}

/**
 * A day is fulfilled when every counted dimension is scored and none is below
 * the threshold. Balance matters more than total.
 */
export function dayStatus(
  scores: Scores,
  threshold: number = DEFAULT_THRESHOLD,
  counted: readonly DimensionId[] = DIMENSION_IDS,
): DayStatus {
  let met = 0;
  const missing: DimensionId[] = [];
  let weakest: DayStatus["weakest"];

  for (const id of counted) {
    const value = scores[id];
    if (value === undefined) {
      missing.push(id);
      continue;
    }
    if (value >= threshold) met += 1;
    if (!weakest || value < weakest.value) weakest = { id, value };
  }

  return {
    fulfilled: counted.length > 0 && missing.length === 0 && met === counted.length,
    met,
    total: counted.length,
    missing,
    weakest,
  };
}

export function isFulfilled(
  scores: Scores,
  threshold: number = DEFAULT_THRESHOLD,
  counted: readonly DimensionId[] = DIMENSION_IDS,
): boolean {
  return dayStatus(scores, threshold, counted).fulfilled;
}
