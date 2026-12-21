import { describe, expect, it } from "vitest";
import { currentStreak, longestStreak } from "./streaks";

describe("currentStreak", () => {
  it("counts back from today", () => {
    const days = new Set(["2026-12-20", "2026-12-21", "2026-12-22"]);
    expect(currentStreak(days, "2026-12-22")).toBe(3);
  });

  it("keeps yesterday's streak while today is still in progress", () => {
    const days = new Set(["2026-12-20", "2026-12-21"]);
    expect(currentStreak(days, "2026-12-22")).toBe(2);
  });

  it("is 0 after a missed day", () => {
    const days = new Set(["2026-12-19", "2026-12-20"]);
    expect(currentStreak(days, "2026-12-22")).toBe(0);
  });

  it("crosses month and year boundaries", () => {
    const days = new Set(["2026-12-31", "2027-01-01"]);
    expect(currentStreak(days, "2027-01-01")).toBe(2);
  });
});

describe("longestStreak", () => {
  it("finds the longest run", () => {
    const days = new Set(["2026-12-01", "2026-12-02", "2026-12-05", "2026-12-06", "2026-12-07"]);
    expect(longestStreak(days)).toBe(3);
  });

  it("is 0 for no days", () => {
    expect(longestStreak(new Set())).toBe(0);
  });
});
