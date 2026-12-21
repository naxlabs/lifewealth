import { z } from "zod";
import { DIMENSION_IDS, type DimensionId } from "@/domain/dimensions";
import { isDateKey } from "@/domain/dates";

export const SCHEMA_VERSION = 1;

const dimensionEnum = z.enum(DIMENSION_IDS as [DimensionId, ...DimensionId[]]);

export const ScoreValueSchema = z.object({
  value: z.number().int().min(0).max(100).multipleOf(5),
  at: z.number().int().nonnegative(),
});

export const NOTE_MAX = 280;

export const EntryDocSchema = z.object({
  _id: z.string().regex(/^entry:\d{4}-\d{2}-\d{2}$/),
  _rev: z.string().optional(),
  type: z.literal("entry"),
  date: z.string().refine(isDateKey, "Invalid date"),
  scores: z.partialRecord(dimensionEnum, ScoreValueSchema),
  notes: z.partialRecord(dimensionEnum, z.string().max(NOTE_MAX)),
  dayNote: z.string().max(NOTE_MAX).optional(),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
  schemaVersion: z.literal(SCHEMA_VERSION),
});

export type EntryDoc = z.infer<typeof EntryDocSchema>;

export const ThemeSchema = z.enum(["system", "light", "dark"]);
export type Theme = z.infer<typeof ThemeSchema>;

export const SettingsDocSchema = z.object({
  _id: z.literal("settings:user"),
  _rev: z.string().optional(),
  type: z.literal("settings"),
  displayName: z.string().max(40),
  threshold: z.number().int().min(0).max(100).multipleOf(5),
  weekStart: z.union([z.literal(0), z.literal(1)]),
  theme: ThemeSchema,
  counted: z.array(dimensionEnum).min(1),
  onboarded: z.boolean(),
  /** Life calendar: optional, stays on this device unless the user exports it. */
  birthDate: z.string().refine(isDateKey, "Invalid date").optional(),
  lifeYears: z.number().int().min(1).max(120).default(90),
  updatedAt: z.number().int().nonnegative(),
  schemaVersion: z.literal(SCHEMA_VERSION),
});

export type SettingsDoc = z.infer<typeof SettingsDocSchema>;
export type Settings = Omit<SettingsDoc, "_id" | "_rev" | "type" | "schemaVersion" | "updatedAt">;

/** Export file format. Entries and settings are stored without PouchDB revisions. */
export const BackupSchema = z.object({
  app: z.literal("lifewealth-app"),
  format: z.literal(1),
  exportedAt: z.string(),
  settings: SettingsDocSchema.omit({ _rev: true }).optional(),
  entries: z.array(EntryDocSchema.omit({ _rev: true })),
});

export type Backup = z.infer<typeof BackupSchema>;
