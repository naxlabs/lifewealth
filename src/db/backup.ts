import { DIMENSIONS } from "@/domain/dimensions";
import { mergeEntries } from "@/domain/merge";
import { dayScore, isFulfilled } from "@/domain/scoring";
import { listEntries, scoresOf } from "./entries";
import { listPeriods } from "./periods";
import { BackupSchema, SettingsDocSchema, type Backup, type EntryDoc } from "./schema";
import { SETTINGS_ID } from "./settings";
import { isNotFound, type Db } from "./types";

function stripRev<T extends { _rev?: string }>(doc: T): Omit<T, "_rev"> {
  const copy = { ...doc };
  delete copy._rev;
  return copy;
}

export async function exportBackup(db: Db): Promise<Backup> {
  const entries = await listEntries(db, "0000-01-01", "9999-12-31");
  let settings: Backup["settings"];
  try {
    const parsed = SettingsDocSchema.safeParse(await db.get(SETTINGS_ID));
    if (parsed.success) settings = stripRev(parsed.data);
  } catch (error) {
    if (!isNotFound(error)) throw error;
  }
  return {
    app: "lifewealth-app",
    format: 1,
    exportedAt: new Date().toISOString(),
    ...(settings ? { settings } : {}),
    entries: entries.map(stripRev),
    periods: (await listPeriods(db)).map(stripRev),
  };
}

function csvCell(value: string | number | undefined): string {
  if (value === undefined) return "";
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** One row per day: date, the five scores, day score, fulfilled flag, day note. */
export function toCsv(entries: readonly EntryDoc[], threshold: number): string {
  const header = ["date", ...DIMENSIONS.map((d) => d.id), "day_score", "fulfilled", "day_note"];
  const rows = entries.map((entry) => {
    const scores = scoresOf(entry);
    return [
      entry.date,
      ...DIMENSIONS.map((d) => scores[d.id]),
      dayScore(scores),
      isFulfilled(scores, threshold) ? "yes" : "no",
      entry.dayNote,
    ]
      .map(csvCell)
      .join(",");
  });
  return [header.join(","), ...rows].join("\n") + "\n";
}

export interface ImportResult {
  added: number;
  merged: number;
  settingsRestored: boolean;
}

/**
 * Import a backup. "merge" keeps the newest value per score on days that
 * exist on both sides; "replace" lets the file win for every day it contains.
 */
export async function importBackup(db: Db, raw: unknown, mode: "merge" | "replace" = "merge"): Promise<ImportResult> {
  const backup = BackupSchema.parse(raw);
  const existing = new Map((await listEntries(db, "0000-01-01", "9999-12-31")).map((e) => [e._id, e]));

  let added = 0;
  let merged = 0;
  const docs: object[] = backup.entries.map((incoming) => {
    const current = existing.get(incoming._id);
    if (!current) {
      added += 1;
      return incoming;
    }
    merged += 1;
    const next = mode === "merge" ? mergeEntries(current, { ...incoming, _rev: current._rev }) : incoming;
    return { ...next, _rev: current._rev };
  });

  // Period ratings (week, month and year boxes of the Life calendar)
  const existingPeriods = new Map((await listPeriods(db)).map((p) => [p._id, p]));
  for (const incoming of backup.periods ?? []) {
    const current = existingPeriods.get(incoming._id);
    if (!current) {
      added += 1;
      docs.push(incoming);
      continue;
    }
    merged += 1;
    // Ratings are kept whole: on merge the more recently updated version wins.
    const next = mode === "merge" && current.updatedAt > incoming.updatedAt ? current : { ...incoming };
    docs.push({ ...next, _rev: current._rev });
  }

  const results = await db.bulkDocs(docs);
  const failed = results.filter((r) => "error" in r && r.error);
  if (failed.length > 0) throw new Error(`${failed.length} days could not be imported`);

  let settingsRestored = false;
  if (backup.settings && mode === "replace") {
    let rev: string | undefined;
    try {
      rev = (await db.get(SETTINGS_ID))._rev;
    } catch (error) {
      if (!isNotFound(error)) throw error;
    }
    await db.put({ ...backup.settings, ...(rev ? { _rev: rev } : {}) });
    settingsRestored = true;
  }

  return { added, merged, settingsRestored };
}
