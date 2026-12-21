import { DIMENSIONS, type DimensionId } from "./dimensions";
import type { DateKey } from "./dates";

/** What the diary needs from a day entry. */
export interface DiarySource {
  date: DateKey;
  dayNote?: string;
  notes: Partial<Record<DimensionId, string>>;
  scores: Partial<Record<DimensionId, { value: number }>>;
}

export interface DiaryNote {
  /** "day" for the note on the whole day, otherwise the area it belongs to. */
  area: DimensionId | "day";
  text: string;
  score?: number;
}

export interface DiaryDay {
  date: DateKey;
  notes: DiaryNote[];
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
export function buildDiary(entries: readonly DiarySource[]): DiaryDay[] {
  const days: DiaryDay[] = [];
  for (const entry of entries) {
    const notes: DiaryNote[] = [];
    if (entry.dayNote?.trim()) notes.push({ area: "day", text: entry.dayNote.trim() });
    for (const dim of DIMENSIONS) {
      const text = entry.notes[dim.id]?.trim();
      if (text) notes.push({ area: dim.id, text, score: entry.scores[dim.id]?.value });
    }
    if (notes.length > 0) days.push({ date: entry.date, notes });
  }
  return days.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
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
    if (filter.from && day.date < filter.from) continue;
    if (filter.to && day.date > filter.to) continue;
    const notes = day.notes.filter((note) => {
      if (area !== "all" && note.area !== area) return false;
      if (terms.length === 0) return true;
      const text = normalize(note.text);
      return terms.every((term) => text.includes(term));
    });
    if (notes.length > 0) result.push({ date: day.date, notes });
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

/** Number of notes across the given days. */
export function noteCount(days: readonly DiaryDay[]): number {
  return days.reduce((sum, day) => sum + day.notes.length, 0);
}
