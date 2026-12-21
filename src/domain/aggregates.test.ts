import { describe, expect, it } from "vitest";
import { balanceIndex, changeVs, fulfilledCount, periodAverages } from "./aggregates";

const days = [
  { date: "2026-12-20", scores: { financial: 80, social: 40, time: 60, health: 50, spiritual: 70 } },
  { date: "2026-12-21", scores: { financial: 60, social: 60, time: 60, health: 60, spiritual: 60 } },
  { date: "2026-12-22", scores: { financial: 100, social: 20 } },
];

describe("periodAverages", () => {
  it("averages only logged values per dimension", () => {
    expect(periodAverages(days)).toEqual({ financial: 80, social: 40, time: 60, health: 55, spiritual: 65 });
  });

  it("leaves out dimensions with no values", () => {
    expect(periodAverages([{ date: "2026-12-22", scores: { time: 45 } }])).toEqual({ time: 45 });
  });
});

describe("fulfilledCount", () => {
  it("counts fulfilled days only", () => {
    expect(fulfilledCount(days, 50)).toBe(1);
    expect(fulfilledCount(days, 40)).toBe(2);
  });
});

describe("balanceIndex", () => {
  it("is lowest average over highest", () => {
    expect(balanceIndex({ financial: 80, social: 40 })).toBe(0.5);
    expect(balanceIndex({ financial: 60, social: 60 })).toBe(1);
  });

  it("handles edge cases", () => {
    expect(balanceIndex({ financial: 60 })).toBeUndefined();
    expect(balanceIndex({ financial: 0, social: 0 })).toBe(1);
  });
});

describe("changeVs", () => {
  it("returns point changes for dimensions present in both periods", () => {
    expect(changeVs({ financial: 70, social: 48 }, { financial: 60, time: 50 })).toEqual({ financial: 10 });
  });
});
