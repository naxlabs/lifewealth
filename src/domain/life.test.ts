import { describe, expect, it } from "vitest";
import { boxAverages, boxIndex, boxPosition, boxRange, boxShades, lifeLayout, lifeStats, rowAge } from "./life";

const birth = "1992-03-12";

describe("lifeLayout", () => {
  it("lays out weeks, months and years", () => {
    expect(lifeLayout("weeks", 90)).toEqual({ rows: 90, cols: 52, total: 4680 });
    expect(lifeLayout("months", 90)).toEqual({ rows: 45, cols: 24, total: 1080 });
    expect(lifeLayout("months", 85)).toEqual({ rows: 43, cols: 24, total: 1020 });
    expect(lifeLayout("years", 85)).toEqual({ rows: 9, cols: 10, total: 85 });
  });
});

describe("boxIndex", () => {
  it("starts every year of age on the birthday", () => {
    expect(boxIndex("weeks", birth, "1992-03-12")).toBe(0);
    expect(boxIndex("weeks", birth, "1992-03-18")).toBe(0);
    expect(boxIndex("weeks", birth, "1992-03-19")).toBe(1);
    expect(boxIndex("weeks", birth, "1993-03-11")).toBe(51); // last days of the year stay in week 52
    expect(boxIndex("weeks", birth, "1993-03-12")).toBe(52);
  });

  it("counts months and years of age", () => {
    expect(boxIndex("months", birth, "1992-04-11")).toBe(0);
    expect(boxIndex("months", birth, "1992-04-12")).toBe(1);
    expect(boxIndex("years", birth, "2026-12-22")).toBe(34);
  });

  it("is -1 before birth", () => {
    expect(boxIndex("weeks", birth, "1990-01-01")).toBe(-1);
  });

  it("handles a 29 February birthday", () => {
    expect(boxIndex("years", "2000-02-29", "2001-02-28")).toBe(1);
    expect(boxIndex("weeks", "2000-02-29", "2001-02-27")).toBe(51);
    expect(boxIndex("months", "2000-01-31", "2000-02-29")).toBe(1);
  });
});

describe("boxRange", () => {
  it("returns the days a box covers", () => {
    expect(boxRange("weeks", birth, 0)).toEqual({ from: "1992-03-12", to: "1992-03-18" });
    expect(boxRange("weeks", birth, 51)).toEqual({ from: "1993-03-04", to: "1993-03-11" });
    expect(boxRange("months", birth, 1)).toEqual({ from: "1992-04-12", to: "1992-05-11" });
    expect(boxRange("years", birth, 34)).toEqual({ from: "2026-03-12", to: "2027-03-11" });
  });

  it("round-trips with boxIndex", () => {
    for (const i of [0, 7, 51, 52, 1799, 4679]) {
      const { from, to } = boxRange("weeks", birth, i);
      expect(boxIndex("weeks", birth, from)).toBe(i);
      expect(boxIndex("weeks", birth, to)).toBe(i);
    }
  });
});

describe("lifeStats", () => {
  it("reports progress through a 90-year life", () => {
    const stats = lifeStats("weeks", birth, 90, "2026-12-22");
    expect(stats.ageYears).toBe(34);
    expect(stats.current).toBe(34 * 52 + 40);
    expect(stats.lived).toBe(1808);
    expect(stats.remaining).toBe(4680 - 1808);
    expect(stats.percent).toBe(38.6); // 12,703 of 32,872 days
  });

  it("caps at 100% past the expected lifespan", () => {
    const stats = lifeStats("years", "1900-01-01", 90, "2026-12-22");
    expect(stats.percent).toBe(100);
    expect(stats.remaining).toBe(0);
  });
});

describe("boxAverages", () => {
  it("averages tracked day scores per box", () => {
    const map = boxAverages("weeks", birth, [
      { date: "2026-12-20", score: 40 },
      { date: "2026-12-22", score: 60 },
      { date: "2026-12-23", score: undefined },
    ]);
    const i = boxIndex("weeks", birth, "2026-12-22");
    expect(map.get(i)).toEqual({ avg: 50, days: 2 });
  });
});

describe("boxPosition and rowAge", () => {
  it("places boxes in rows", () => {
    expect(boxPosition("weeks", 53)).toEqual({ row: 1, col: 1 });
    expect(boxPosition("months", 13)).toEqual({ row: 0, col: 13 }); // second year of the first row
    expect(boxPosition("months", 24)).toEqual({ row: 1, col: 0 });
    expect(boxPosition("years", 34)).toEqual({ row: 3, col: 4 });
    expect(rowAge("months", 5)).toBe(10);
    expect(rowAge("years", 3)).toBe(30);
  });
});

describe("boxShades", () => {
  it("uses your rating over tracked days, per unit", () => {
    const days = [{ date: "2026-12-20", score: 40 }];
    const i = boxIndex("weeks", birth, "2026-12-20");
    const { from } = boxRange("weeks", birth, i);
    const shades = boxShades("weeks", birth, days, [
      { unit: "weeks", from, scores: { health: { value: 80 }, social: { value: 60 } } },
      { unit: "years", from: "2026-03-12", scores: { health: { value: 10 } } },
    ]);
    expect(shades.get(i)).toEqual({ avg: 70, days: 1, rated: true });
    expect(shades.size).toBe(1);
  });

  it("colours a long-ago week from a rating alone", () => {
    const { from } = boxRange("weeks", birth, 300);
    const shades = boxShades("weeks", birth, [], [{ unit: "weeks", from, scores: { time: { value: 25 } } }]);
    expect(shades.get(300)).toEqual({ avg: 25, days: 0, rated: true });
  });

  it("ignores ratings without scores", () => {
    const shades = boxShades("years", birth, [], [{ unit: "years", from: "2000-03-12", scores: {} }]);
    expect(shades.size).toBe(0);
  });
});
