import type { DateKey } from "@/domain/dates";
import type { DimensionId } from "@/domain/dimensions";
import { MAX_LINKS_PER_DAY, normalizeLink } from "@/domain/embeds";
import { normalizeScore } from "@/domain/levels";
import type { LifeUnit } from "@/domain/life";
import { serialized } from "./queue";
import { NOTE_MAX, PeriodDocSchema, SCHEMA_VERSION, type PeriodDoc } from "./schema";
import { isConflict, isNotFound, type Db } from "./types";

export const periodId = (unit: LifeUnit, from: DateKey) => `period:${unit}:${from}`;

export interface PeriodKey {
  unit: LifeUnit;
  from: DateKey;
  to: DateKey;
}

function emptyPeriod({ unit, from, to }: PeriodKey, now: number): PeriodDoc {
  return {
    _id: periodId(unit, from),
    type: "period",
    unit,
    from,
    to,
    scores: {},
    notes: {},
    createdAt: now,
    updatedAt: now,
    schemaVersion: SCHEMA_VERSION,
  };
}

export async function getPeriod(db: Db, unit: LifeUnit, from: DateKey): Promise<PeriodDoc | undefined> {
  try {
    const parsed = PeriodDocSchema.safeParse(await db.get(periodId(unit, from)));
    return parsed.success ? parsed.data : undefined;
  } catch (error) {
    if (isNotFound(error)) return undefined;
    throw error;
  }
}

/** All period ratings, or those of one unit. */
export async function listPeriods(db: Db, unit?: LifeUnit): Promise<PeriodDoc[]> {
  const prefix = unit ? `period:${unit}:` : "period:";
  const result = await db.allDocs({ startkey: prefix, endkey: `${prefix}\uffff`, include_docs: true });
  const periods: PeriodDoc[] = [];
  for (const row of result.rows) {
    const parsed = PeriodDocSchema.safeParse(row.doc);
    if (parsed.success) periods.push(parsed.data);
  }
  return periods;
}

/** True when the rating holds nothing any more (so it can be removed). */
export function isEmptyPeriod(doc: Pick<PeriodDoc, "scores" | "notes" | "note" | "links">): boolean {
  return (
    Object.keys(doc.scores).length === 0 &&
    Object.values(doc.notes).every((n) => !n?.trim()) &&
    !doc.note?.trim() &&
    !(doc.links && doc.links.length > 0)
  );
}

/** Ordered read-modify-write with 409 retry; an emptied rating is deleted. */
export function updatePeriod(db: Db, key: PeriodKey, mutate: (draft: PeriodDoc) => void, now: number = Date.now()) {
  return serialized(`${db.name}:${periodId(key.unit, key.from)}`, async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const current = (await getPeriod(db, key.unit, key.from)) ?? emptyPeriod(key, now);
      const draft: PeriodDoc = structuredClone(current);
      mutate(draft);
      draft.to = key.to;
      draft.updatedAt = now;
      try {
        if (isEmptyPeriod(draft)) {
          if (draft._rev) await db.remove(draft._id, draft._rev);
          return undefined;
        }
        const valid = PeriodDocSchema.parse(draft);
        const res = await db.put(valid);
        return { ...valid, _rev: res.rev };
      } catch (error) {
        if (!isConflict(error)) throw error;
      }
    }
    throw new Error("Could not save the rating");
  });
}

export const setPeriodScore = (db: Db, key: PeriodKey, dim: DimensionId, value: number, now = Date.now()) =>
  updatePeriod(db, key, (d) => void (d.scores[dim] = { value: normalizeScore(value), at: now }), now);

export const clearPeriodScore = (db: Db, key: PeriodKey, dim: DimensionId, now = Date.now()) =>
  updatePeriod(db, key, (d) => void delete d.scores[dim], now);

export function setPeriodNote(db: Db, key: PeriodKey, dim: DimensionId | "period", text: string, now = Date.now()) {
  return updatePeriod(
    db,
    key,
    (d) => {
      if (dim === "period") {
        const value = text.slice(0, NOTE_MAX * 4);
        if (value.trim()) d.note = value;
        else delete d.note;
      } else {
        const value = text.slice(0, NOTE_MAX);
        if (value.trim()) d.notes[dim] = value;
        else delete d.notes[dim];
      }
    },
    now,
  );
}

export async function addPeriodLink(db: Db, key: PeriodKey, input: string, now = Date.now()): Promise<boolean> {
  const link = normalizeLink(input);
  if (!link) return false;
  let added = false;
  await updatePeriod(
    db,
    key,
    (d) => {
      const links = d.links ?? [];
      if (links.includes(link) || links.length >= MAX_LINKS_PER_DAY) return;
      d.links = [...links, link];
      added = true;
    },
    now,
  );
  return added;
}

export const removePeriodLink = (db: Db, key: PeriodKey, link: string, now = Date.now()) =>
  updatePeriod(
    db,
    key,
    (d) => {
      const links = (d.links ?? []).filter((l) => l !== link);
      if (links.length > 0) d.links = links;
      else delete d.links;
    },
    now,
  );

/** Removes the whole rating (scores, notes and links) of a period. */
export async function deletePeriod(db: Db, unit: LifeUnit, from: DateKey): Promise<void> {
  await serialized(`${db.name}:${periodId(unit, from)}`, async () => {
    const doc = await getPeriod(db, unit, from);
    if (doc?._rev) await db.remove(doc._id, doc._rev);
  });
}
