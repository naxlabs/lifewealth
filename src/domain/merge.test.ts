import { describe, expect, it } from "vitest";
import { mergeEntries, type MergeableEntry } from "./merge";

const phone: MergeableEntry = {
  scores: { financial: { value: 80, at: 100 }, social: { value: 40, at: 300 } },
  notes: { social: "Called mum" },
  createdAt: 50,
  updatedAt: 300,
};

const laptop: MergeableEntry = {
  scores: { financial: { value: 60, at: 200 }, health: { value: 70, at: 150 } },
  notes: { health: "Gym" },
  dayNote: "Good day",
  createdAt: 40,
  updatedAt: 200,
};

describe("mergeEntries", () => {
  it("keeps the newest value per dimension and never drops a score", () => {
    const merged = mergeEntries(phone, laptop);
    expect(merged.scores).toEqual({
      financial: { value: 60, at: 200 },
      social: { value: 40, at: 300 },
      health: { value: 70, at: 150 },
    });
  });

  it("combines notes and keeps the earliest createdAt and latest updatedAt", () => {
    const merged = mergeEntries(phone, laptop);
    expect(merged.notes).toEqual({ social: "Called mum", health: "Gym" });
    expect(merged.dayNote).toBe("Good day");
    expect(merged.createdAt).toBe(40);
    expect(merged.updatedAt).toBe(300);
  });

  it("is symmetric for scores", () => {
    expect(mergeEntries(phone, laptop).scores).toEqual(mergeEntries(laptop, phone).scores);
  });
});
