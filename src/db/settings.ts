import { DIMENSION_IDS } from "@/domain/dimensions";
import { DEFAULT_THRESHOLD } from "@/domain/scoring";
import { SCHEMA_VERSION, SettingsDocSchema, type Settings, type SettingsDoc } from "./schema";
import { isConflict, isNotFound, type Db } from "./types";

export const SETTINGS_ID = "settings:user";

export const DEFAULT_SETTINGS: Settings = {
  displayName: "",
  threshold: DEFAULT_THRESHOLD,
  weekStart: 1,
  theme: "system",
  counted: [...DIMENSION_IDS],
  onboarded: false,
  lifeYears: 90,
  autoEmbeds: false,
};

function toDoc(settings: Settings, now: number, rev?: string): SettingsDoc {
  return {
    _id: SETTINGS_ID,
    ...(rev ? { _rev: rev } : {}),
    type: "settings",
    ...settings,
    updatedAt: now,
    schemaVersion: SCHEMA_VERSION,
  };
}

async function getDoc(db: Db): Promise<SettingsDoc | undefined> {
  try {
    const parsed = SettingsDocSchema.safeParse(await db.get(SETTINGS_ID));
    return parsed.success ? parsed.data : undefined;
  } catch (error) {
    if (isNotFound(error)) return undefined;
    throw error;
  }
}

export async function getSettings(db: Db): Promise<Settings> {
  const doc = await getDoc(db);
  if (!doc) return { ...DEFAULT_SETTINGS };
  const { displayName, threshold, weekStart, theme, counted, onboarded, birthDate, lifeYears, autoEmbeds } = doc;
  return {
    displayName,
    threshold,
    weekStart,
    theme,
    counted,
    onboarded,
    lifeYears,
    autoEmbeds,
    ...(birthDate ? { birthDate } : {}),
  };
}

export async function updateSettings(db: Db, patch: Partial<Settings>, now: number = Date.now()): Promise<Settings> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const doc = await getDoc(db);
    const current = doc ? await getSettings(db) : { ...DEFAULT_SETTINGS };
    const next: Settings = { ...current, ...patch };
    const valid = SettingsDocSchema.parse(toDoc(next, now, doc?._rev));
    try {
      await db.put(valid);
      return next;
    } catch (error) {
      if (!isConflict(error)) throw error;
    }
  }
  throw new Error("Could not save settings");
}
