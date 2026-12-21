/** Score scale: whole numbers 0 to 100 in steps of 5, shown as five color levels. */
export const SCORE_MIN = 0;
export const SCORE_MAX = 100;
export const SCORE_STEP = 5;

/** Lowest score of levels 1 to 4. Level 0 is 0 to 19. */
export const LEVEL_EDGES = [20, 40, 60, 80] as const;

export type Level = 0 | 1 | 2 | 3 | 4;
/** -1 means "not logged". */
export type LevelOrEmpty = Level | -1;

export const LEVEL_LABELS: Record<Level, string> = {
  0: "Neglected",
  1: "Low",
  2: "Fair",
  3: "Good",
  4: "Thriving",
};

export const QUICK_PICKS = [20, 40, 60, 80, 100] as const;

export function scoreToLevel(score: number | undefined): LevelOrEmpty {
  if (score === undefined || Number.isNaN(score)) return -1;
  return LEVEL_EDGES.filter((edge) => score >= edge).length as Level;
}

export function levelLabel(score: number | undefined): string {
  const level = scoreToLevel(score);
  return level === -1 ? "Not scored" : LEVEL_LABELS[level];
}

/** Clamp to 0..100 and snap to the nearest step of 5. */
export function normalizeScore(value: number): number {
  if (!Number.isFinite(value)) return SCORE_MIN;
  const snapped = Math.round(value / SCORE_STEP) * SCORE_STEP;
  return Math.min(SCORE_MAX, Math.max(SCORE_MIN, snapped));
}

export function isValidScore(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= SCORE_MIN &&
    value <= SCORE_MAX &&
    value % SCORE_STEP === 0
  );
}
