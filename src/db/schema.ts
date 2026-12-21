import { z } from "zod";
import { DIMENSION_IDS, type DimensionId } from "@/domain/dimensions";
import { isDateKey } from "@/domain/dates";
import { MAX_LINK_LENGTH, MAX_LINKS_PER_DAY } from "@/domain/embeds";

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
  /** Links (for example social media posts) attached to the day; shown in the Life Diary. */
  links: z.array(z.url({ protocol: /^https$/ }).max(MAX_LINK_LENGTH)).max(MAX_LINKS_PER_DAY).optional(),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
  schemaVersion: z.literal(SCHEMA_VERSION),
});

export type EntryDoc = z.infer<typeof EntryDocSchema>;

/**
 * Your own rating of a whole week, month or year of life (from the Life
 * calendar), with notes and links. Keyed by unit and start date, not by box
 * number, so it stays attached to the right dates if the birth date changes.
 */
export const PeriodUnitSchema = z.enum(["weeks", "months", "years"]);

export const PeriodDocSchema = z.object({
  _id: z.string().regex(/^period:(weeks|months|years):\d{4}-\d{2}-\d{2}$/),
  _rev: z.string().optional(),
  type: z.literal("period"),
  unit: PeriodUnitSchema,
  from: z.string().refine(isDateKey, "Invalid date"),
  to: z.string().refine(isDateKey, "Invalid date"),
  scores: z.partialRecord(dimensionEnum, ScoreValueSchema),
  notes: z.partialRecord(dimensionEnum, z.string().max(NOTE_MAX)),
  /** Note on the whole period. */
  note: z.string().max(NOTE_MAX * 4).optional(),
  links: z.array(z.url({ protocol: /^https$/ }).max(MAX_LINK_LENGTH)).max(MAX_LINKS_PER_DAY).optional(),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
  schemaVersion: z.literal(SCHEMA_VERSION),
});

export type PeriodDoc = z.infer<typeof PeriodDocSchema>;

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
  /** Load social media embeds in the diary without asking first (off by default: privacy). */
  autoEmbeds: z.boolean().default(false),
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
  periods: z.array(PeriodDocSchema.omit({ _rev: true })).optional(),
});

export type Backup = z.infer<typeof BackupSchema>;
