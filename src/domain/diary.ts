import { DIMENSIONS, type DimensionId } from "./dimensions";
import { linksInText } from "./embeds";
import type { DateKey } from "./dates";

/** What the diary needs from a day entry. */
export interface DiarySource {
  date: DateKey;
  dayNote?: string;
  links?: string[];
  notes: Partial<Record<DimensionId, string>>;
  scores: Partial<Record<DimensionId, { value: number }>>;
}

export interface DiaryNote {
  /** "day" for the note on the whole day, otherwise the area it belongs to. */
  area: DimensionId | "day";
  text: string;
  score?: number;
}

/** A rated week, month or year from the Life calendar. */
export interface DiaryPeriodSource {
  unit: "weeks" | "months" | "years";
  from: DateKey;
  to: DateKey;
  note?: string;
  links?: string[];
  notes: Partial<Record<DimensionId, string>>;
  scores: Partial<Record<DimensionId, { value: number }>>;
}

export interface DiaryDay {
  /** Unique key: the date for days, "unit:from" for periods. */
  key: string;
  date: DateKey;
  /** Set for week, month and year entries; days leave it out. */
  period?: { unit: DiaryPeriodSource["unit"]; from: DateKey; to: DateKey; avg?: number };
  notes: DiaryNote[];
  /** Links attached to the day plus links written inside its notes, without duplicates. */
  links: string[];
}

export type DiaryArea = DimensionId | "day" | "all";

export interface DiaryFilter {
  query?: string;
  area?: DiaryArea;
  from?: DateKey;
  to?: DateKey;
}

/**
 * Turns day entries into diary days: the day note first, then area notes in
 * the app's fixed order. Days without any note are left out. Newest first.
 */
export function buildDiary(entries: readonly DiarySource[], periods: readonly DiaryPeriodSource[] = []): DiaryDay[] {
  const days: DiaryDay[] = [];
  for (const p of periods) {
    const notes = notesOf(p.note, p.notes, p.scores);
    const links = [...new Set([...(p.links ?? []), ...notes.flatMap((n) => linksInText(n.text))])];
    if (notes.length === 0 && links.length === 0) continue;
    const values = Object.values(p.scores).map((s) => s?.value).filter((v): v is number => v !== undefined);
    const avg = values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : undefined;
    days.push({ key: `${p.unit}:${p.from}`, date: p.from, period: { unit: p.unit, from: p.from, to: p.to, ...(avg !== undefined ? { avg } : {}) }, notes, links });
  }
  for (const entry of entries) {
    const notes = notesOf(entry.dayNote, entry.notes, entry.scores);
    const links = [...new Set([...(entry.links ?? []), ...notes.flatMap((n) => linksInText(n.text))])];
    if (notes.length > 0 || links.length > 0) days.push({ key: entry.date, date: entry.date, notes, links });
  }
  // Newest first; on the same start date, days come before longer periods.
  const span = (d: DiaryDay) => (d.period ? { weeks: 1, months: 2, years: 3 }[d.period.unit] : 0);
  return days.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : span(a) - span(b)));
}

function notesOf(
  main: string | undefined,
  notes: Partial<Record<DimensionId, string>>,
  scores: Partial<Record<DimensionId, { value: number }>>,
): DiaryNote[] {
  const result: DiaryNote[] = [];
  if (main?.trim()) result.push({ area: "day", text: main.trim() });
  for (const dim of DIMENSIONS) {
    const text = notes[dim.id]?.trim();
    if (text) result.push({ area: dim.id, text, score: scores[dim.id]?.value });
  }
  return result;
}

const normalize = (text: string) => text.toLocaleLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");

/** Keeps the days (and, within them, the notes) that match the search, area and date range. */
export function filterDiary(days: readonly DiaryDay[], filter: DiaryFilter): DiaryDay[] {
  const terms = normalize(filter.query ?? "")
    .split(/\s+/)
    .filter(Boolean);
  const area = filter.area ?? "all";
  const result: DiaryDay[] = [];
  for (const day of days) {
    // Days must fall inside the range; periods only need to overlap it.
    const start = day.date;
    const end = day.period?.to ?? day.date;
    if (filter.from && end < filter.from) continue;
    if (filter.to && start > filter.to) continue;
    const notes = day.notes.filter((note) => {
      if (area !== "all" && note.area !== area) return false;
      if (terms.length === 0) return true;
      const text = normalize(note.text);
      return terms.every((term) => text.includes(term));
    });
    // Links belong to the whole day: shown with "All" or "Day notes", and searchable by their address.
    const links =
      area === "all" || area === "day"
        ? day.links.filter((link) => terms.every((term) => normalize(link).includes(term)))
        : [];
    if (notes.length > 0 || links.length > 0) result.push({ ...day, notes, links });
  }
  return result;
}

/**
 * Splits text into plain and matching parts, for highlighting search terms.
 * Matches the same way as the search: case- and accent-insensitive.
 */
export function highlightParts(text: string, query: string): { text: string; match: boolean }[] {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [{ text, match: false }];

  // Normalise character by character, remembering where each one came from.
  let folded = "";
  const origin: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    const piece = normalize(text[i]!);
    for (let k = 0; k < piece.length; k += 1) origin.push(i);
    folded += piece;
  }

  const marked = new Array<boolean>(text.length).fill(false);
  for (const term of terms) {
    let at = folded.indexOf(term);
    while (at !== -1) {
      for (let k = at; k < at + term.length; k += 1) marked[origin[k]!] = true;
      at = folded.indexOf(term, at + term.length);
    }
  }

  const parts: { text: string; match: boolean }[] = [];
  for (let i = 0; i < text.length; i += 1) {
    const last = parts.at(-1);
    if (last && last.match === marked[i]) last.text += text[i];
    else parts.push({ text: text[i]!, match: marked[i]! });
  }
  return parts;
}

/** Number of links across the given days. */
export function linkCount(days: readonly DiaryDay[]): number {
  return days.reduce((sum, day) => sum + day.links.length, 0);
}

/** Number of notes across the given days. */
export function noteCount(days: readonly DiaryDay[]): number {
  return days.reduce((sum, day) => sum + day.notes.length, 0);
}
