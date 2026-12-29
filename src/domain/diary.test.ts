import { describe, expect, it } from "vitest";
import { buildDiary, filterDiary, highlightParts, linkCount, noteCount, type DiarySource } from "./diary";

const entries: DiarySource[] = [
  {
    date: "2026-12-20",
    notes: { health: "Long walk by the beach" },
    scores: { health: { value: 70 } },
  },
  {
    date: "2026-12-22",
    dayNote: "  Calm day, finished the report.  ",
    notes: { social: "Called Mum", financial: "Paid the café bill" },
    scores: { social: { value: 60 } },
  },
  { date: "2026-12-21", notes: {}, scores: { time: { value: 50 } } },
];

describe("buildDiary", () => {
  it("keeps only days with notes, newest first, day note before area notes", () => {
    const diary = buildDiary(entries);
    expect(diary.map((d) => d.date)).toEqual(["2026-12-22", "2026-12-20"]);
    expect(diary[0]!.notes).toEqual([
      { area: "day", text: "Calm day, finished the report." },
      { area: "financial", text: "Paid the café bill", score: undefined },
      { area: "social", text: "Called Mum", score: 60 },
    ]);
    expect(noteCount(diary)).toBe(4);
  });

  it("collects attached links and links written in notes, and keeps link-only days", () => {
    const diary = buildDiary([
      { date: "2026-12-23", links: ["https://youtu.be/abc"], notes: {}, scores: {} },
      {
        date: "2026-12-24",
        links: ["https://x.com/a/status/1"],
        notes: { social: "Party pics https://instagram.com/p/AB1/ and https://x.com/a/status/1" },
        scores: {},
      },
    ]);
    expect(diary.map((d) => d.links)).toEqual([
      ["https://x.com/a/status/1", "https://instagram.com/p/AB1/"],
      ["https://youtu.be/abc"],
    ]);
    expect(linkCount(diary)).toBe(3);
    expect(filterDiary(diary, { query: "youtu" }).map((d) => d.date)).toEqual(["2026-12-23"]);
    expect(filterDiary(diary, { area: "health" })).toHaveLength(0);
  });
});

describe("period entries", () => {
  it("adds rated weeks, months and years with notes, sorted with days, and filters by overlap", () => {
    const diary = buildDiary(entries, [
      { unit: "weeks", from: "2026-12-17", to: "2026-12-23", note: "Big week", notes: {}, scores: { health: { value: 80 }, time: { value: 60 } } },
      { unit: "years", from: "2026-03-12", to: "2027-03-11", notes: { social: "New friends" }, scores: {} },
      { unit: "months", from: "2026-11-12", to: "2026-12-11", notes: {}, scores: { time: { value: 50 } } }, // no notes: left out
    ]);
    expect(diary.map((d) => d.key)).toEqual(["2026-12-22", "2026-12-20", "weeks:2026-12-17", "years:2026-03-12"]);
    expect(diary.find((d) => d.key === "weeks:2026-12-17")?.period).toEqual({ unit: "weeks", from: "2026-12-17", to: "2026-12-23", avg: 70 });
    expect(filterDiary(diary, { from: "2026-12-21", to: "2026-12-21" }).map((d) => d.key)).toEqual(["weeks:2026-12-17", "years:2026-03-12"]);
  });
});

describe("filterDiary", () => {
  const diary = buildDiary(entries);

  it("searches case- and accent-insensitively, all terms must match", () => {
    expect(filterDiary(diary, { query: "CAFE" })[0]!.notes.map((n) => n.area)).toEqual(["financial"]);
    expect(filterDiary(diary, { query: "walk beach" })).toHaveLength(1);
    expect(filterDiary(diary, { query: "walk mum" })).toHaveLength(0);
  });

  it("filters by area and date range", () => {
    expect(filterDiary(diary, { area: "health" }).map((d) => d.date)).toEqual(["2026-12-20"]);
    expect(filterDiary(diary, { area: "day" })[0]!.notes).toHaveLength(1);
    expect(filterDiary(diary, { from: "2026-12-21", to: "2026-12-31" }).map((d) => d.date)).toEqual(["2026-12-22"]);
  });
});

describe("highlightParts", () => {
  it("marks matching parts and escapes special characters", () => {
    expect(highlightParts("Called Mum today", "mum")).toEqual([
      { text: "Called ", match: false },
      { text: "Mum", match: true },
      { text: " today", match: false },
    ]);
    expect(highlightParts("Cost (est.) $5", "(est.)")).toEqual([
      { text: "Cost ", match: false },
      { text: "(est.)", match: true },
      { text: " $5", match: false },
    ]);
    expect(highlightParts("No query", "")).toEqual([{ text: "No query", match: false }]);
  });

  it("highlights accent-insensitively, like the search", () => {
    expect(highlightParts("Paid the café bill", "cafe")).toEqual([
      { text: "Paid the ", match: false },
      { text: "café", match: true },
      { text: " bill", match: false },
    ]);
  });
});
