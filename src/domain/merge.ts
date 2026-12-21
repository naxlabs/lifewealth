import { DIMENSION_IDS } from "./dimensions";

export interface ScoreValue {
  value: number;
  /** Epoch ms when this one score last changed. */
  at: number;
}

export interface MergeableEntry {
  scores: Partial<Record<(typeof DIMENSION_IDS)[number], ScoreValue>>;
  notes: Partial<Record<(typeof DIMENSION_IDS)[number], string>>;
  dayNote?: string;
  links?: string[];
  createdAt: number;
  updatedAt: number;
}

/**
 * Field-level merge of two versions of the same day, used for sync conflicts
 * and imports. Each score keeps the version with the newest `at`; notes come
 * from the most recently updated version when both have one.
 */
export function mergeEntries<T extends MergeableEntry>(a: T, b: T): T {
  const newer = b.updatedAt >= a.updatedAt ? b : a;
  const older = newer === a ? b : a;

  const scores: MergeableEntry["scores"] = {};
  for (const id of DIMENSION_IDS) {
    const x = a.scores[id];
    const y = b.scores[id];
    if (x && y) scores[id] = y.at >= x.at ? y : x;
    else if (x || y) scores[id] = (x ?? y) as ScoreValue;
  }

  const notes: MergeableEntry["notes"] = { ...older.notes, ...newer.notes };
  const dayNote = newer.dayNote ?? older.dayNote;
  // Links from both versions are kept (newest first, no duplicates).
  const links = [...new Set([...(newer.links ?? []), ...(older.links ?? [])])].slice(0, 10);

  return {
    ...newer,
    scores,
    notes,
    ...(dayNote !== undefined ? { dayNote } : {}),
    ...(links.length > 0 ? { links } : {}),
    createdAt: Math.min(a.createdAt, b.createdAt),
    updatedAt: Math.max(a.updatedAt, b.updatedAt),
  };
}
