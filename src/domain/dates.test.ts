import { describe, expect, it } from "vitest";
import { daysBetween, isDateKey, periodRange, rangeKeys, shiftKey, toDateKey, weekStartKey } from "./dates";

describe("dates", () => {
  it("formats local dates as YYYY-MM-DD", () => {
    expect(toDateKey(new Date(2026, 11, 22, 23, 59))).toBe("2026-12-22");
  });

  it("validates keys", () => {
    expect(isDateKey("2026-12-22")).toBe(true);
    expect(isDateKey("2026-02-30")).toBe(false);
    expect(isDateKey("22-12-2026")).toBe(false);
  });

  it("shifts and counts days across year ends", () => {
    expect(shiftKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(daysBetween("2026-12-25", "2027-01-01")).toBe(7);
  });

  it("lists inclusive ranges", () => {
    expect(rangeKeys("2026-12-20", "2026-12-22")).toEqual(["2026-12-20", "2026-12-21", "2026-12-22"]);
    expect(rangeKeys("2026-12-22", "2026-12-20")).toEqual([]);
  });

  it("finds the week start for Monday and Sunday weeks", () => {
    // 2026-12-22 is a Tuesday
    expect(weekStartKey("2026-12-22", 1)).toBe("2026-12-21");
    expect(weekStartKey("2026-12-22", 0)).toBe("2026-12-20");
  });
});

describe("periodRange", () => {
  it("builds weeks, months and years around today", () => {
    expect(periodRange("week", "2026-12-22", 0, 1)).toEqual({ from: "2026-12-21", to: "2026-12-27", label: "Week of 21 Dec 2026" });
    expect(periodRange("week", "2026-12-22", -1, 1).from).toBe("2026-12-14");
    expect(periodRange("month", "2026-12-22", -10, 1)).toEqual({ from: "2026-02-01", to: "2026-02-28", label: "February 2026" });
    expect(periodRange("year", "2026-12-22", -1, 1)).toEqual({ from: "2025-01-01", to: "2025-12-31", label: "2025" });
  });
});
