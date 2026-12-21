import type { DimensionId } from "@/domain/dimensions";
import type { DateKey } from "@/domain/dates";
import { MAX_LINKS_PER_DAY, normalizeLink } from "@/domain/embeds";
import { normalizeScore } from "@/domain/levels";
import { mergeEntries } from "@/domain/merge";
import type { Scores } from "@/domain/scoring";
import { EntryDocSchema, NOTE_MAX, SCHEMA_VERSION, type EntryDoc } from "./schema";
import { isConflict, isNotFound, type Db } from "./types";

const MAX_RETRIES = 5;

export const entryId = (date: DateKey) => `entry:${date}` as const;

export function emptyEntry(date: DateKey, now: number = Date.now()): EntryDoc {
  return {
    _id: entryId(date),
    type: "entry",
    date,
    scores: {},
    notes: {},
    createdAt: now,
    updatedAt: now,
    schemaVersion: SCHEMA_VERSION,
  };
}

/** Plain score values of an entry, for the domain functions. */
export function scoresOf(entry: Pick<EntryDoc, "scores"> | undefined): Scores {
  const result: Scores = {};
  if (!entry) return result;
  for (const [id, score] of Object.entries(entry.scores)) {
    if (score) result[id as DimensionId] = score.value;
  }
  return result;
}

export async function getEntry(db: Db, date: DateKey): Promise<EntryDoc | undefined> {
  try {
    const doc = await db.get(entryId(date));
    const parsed = EntryDocSchema.safeParse(doc);
    return parsed.success ? parsed.data : undefined;
  } catch (error) {
    if (isNotFound(error)) return undefined;
    throw error;
  }
}

/** All entries between two dates (inclusive), read straight from the _id index. */
export async function listEntries(db: Db, from: DateKey, to: DateKey): Promise<EntryDoc[]> {
  const result = await db.allDocs({ startkey: entryId(from), endkey: entryId(to), include_docs: true });
  const entries: EntryDoc[] = [];
  for (const row of result.rows) {
    const parsed = EntryDocSchema.safeParse(row.doc);
    if (parsed.success) entries.push(parsed.data);
  }
  return entries;
}

/** Earliest logged date, used for the heatmap year picker. */
export async function firstEntryDate(db: Db): Promise<DateKey | undefined> {
  const result = await db.allDocs({ startkey: "entry:", endkey: "entry:\uffff", limit: 1 });
  const id = result.rows[0]?.id;
  return id ? id.slice("entry:".length) : undefined;
}

/**
 * Read-modify-write with retry on 409 conflicts (another tab or a sync wrote
 * the same day in between). The mutator receives a fresh copy each attempt.
 */
export function updateEntry(
  db: Db,
  date: DateKey,
  mutate: (draft: EntryDoc) => void,
  now: number = Date.now(),
): Promise<EntryDoc> {
  // Writes to the same day run one after another, in the order they were made,
  // so quick successive changes (arrow keys, dragging) never land out of order.
  const key = `${db.name}:${date}`;
  const previous = queues.get(key) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(() => writeEntry(db, date, mutate, now));
  queues.set(key, next);
  void next.finally(() => {
    if (queues.get(key) === next) queues.delete(key);
  }).catch(() => undefined);
  return next;
}

const queues = new Map<string, Promise<unknown>>();

async function writeEntry(db: Db, date: DateKey, mutate: (draft: EntryDoc) => void, now: number): Promise<EntryDoc> {
  for (let attempt = 0; attempt < MAX_RETRIES; attempt += 1) {
    const current = (await getEntry(db, date)) ?? emptyEntry(date, now);
    const draft: EntryDoc = structuredClone(current);
    mutate(draft);
    draft.updatedAt = now;
    const valid = EntryDocSchema.parse(draft);
    try {
      const res = await db.put(valid);
      return { ...valid, _rev: res.rev };
    } catch (error) {
      if (!isConflict(error)) throw error;
    }
  }
  throw new Error(`Could not save ${date} after ${MAX_RETRIES} attempts`);
}

export function setScore(db: Db, date: DateKey, dim: DimensionId, value: number, now: number = Date.now()) {
  return updateEntry(
    db,
    date,
    (draft) => {
      draft.scores[dim] = { value: normalizeScore(value), at: now };
    },
    now,
  );
}

export function clearScore(db: Db, date: DateKey, dim: DimensionId, now: number = Date.now()) {
  return updateEntry(
    db,
    date,
    (draft) => {
      delete draft.scores[dim];
    },
    now,
  );
}

export function setNote(db: Db, date: DateKey, dim: DimensionId | "day", text: string, now: number = Date.now()) {
  const value = text.slice(0, NOTE_MAX);
  return updateEntry(
    db,
    date,
    (draft) => {
      if (dim === "day") {
        if (value.trim()) draft.dayNote = value;
        else delete draft.dayNote;
      } else if (value.trim()) {
        draft.notes[dim] = value;
      } else {
        delete draft.notes[dim];
      }
    },
    now,
  );
}

/**
 * Resolve replication conflicts on one day: merge every conflicting revision
 * field by field (newest score wins per dimension), write the result on the
 * winning revision and delete the losing ones.
 */
export async function resolveConflicts(db: Db, id: string): Promise<boolean> {
  const winner = await db.get(id, { conflicts: true });
  const conflicts = (winner as { _conflicts?: string[] })._conflicts ?? [];
  if (conflicts.length === 0) return false;

  const losers = await Promise.all(conflicts.map((rev) => db.get(id, { rev })));
  const parse = (doc: unknown) => EntryDocSchema.parse(doc);
  const merged = losers.map(parse).reduce((acc, doc) => mergeEntries(acc, doc), parse(winner));

  await db.put({ ...merged, _rev: winner._rev });
  await db.bulkDocs(losers.map((doc) => ({ _id: id, _rev: doc._rev, _deleted: true })));
  return true;
}

/** Adds a link to a day. Returns false (and saves nothing) when it is not a valid web link or already there. */
export async function addLink(db: Db, date: DateKey, input: string, now: number = Date.now()): Promise<boolean> {
  const link = normalizeLink(input);
  if (!link) return false;
  let added = false;
  await updateEntry(
    db,
    date,
    (draft) => {
      const links = draft.links ?? [];
      if (links.includes(link) || links.length >= MAX_LINKS_PER_DAY) return;
      draft.links = [...links, link];
      added = true;
    },
    now,
  );
  return added;
}

export function removeLink(db: Db, date: DateKey, link: string, now: number = Date.now()) {
  return updateEntry(
    db,
    date,
    (draft) => {
      const links = (draft.links ?? []).filter((l) => l !== link);
      if (links.length > 0) draft.links = links;
      else delete draft.links;
    },
    now,
  );
}
