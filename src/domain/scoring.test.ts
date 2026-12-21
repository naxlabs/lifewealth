import { describe, expect, it } from "vitest";
import { dayScore, dayStatus, isFulfilled } from "./scoring";

const sample = { financial: 90, social: 35, time: 30, health: 25, spiritual: 55 };

describe("dayScore", () => {
  it("averages logged scores to one decimal", () => {
    expect(dayScore(sample)).toBe(47);
    expect(dayScore({ financial: 50, social: 55, time: 60 })).toBe(55);
    expect(dayScore({ financial: 33, social: 34, time: 34 })).toBe(33.7);
  });

  it("is undefined when nothing is logged", () => {
    expect(dayScore({})).toBeUndefined();
  });
});

describe("dayStatus", () => {
  it("matches the PRD acceptance example (threshold 50)", () => {
    const status = dayStatus({ financial: 72, social: 55, time: 80, health: 60, spiritual: 35 }, 50);
    expect(status.fulfilled).toBe(false);
    expect(status.met).toBe(4);
    expect(status.weakest).toEqual({ id: "spiritual", value: 35 });

    const fixed = dayStatus({ financial: 72, social: 55, time: 80, health: 60, spiritual: 50 }, 50);
    expect(fixed.fulfilled).toBe(true);
    expect(fixed.met).toBe(5);
  });

  it("balance beats total: 90, 90, 90, 90, 10 is not fulfilled", () => {
    expect(isFulfilled({ financial: 90, social: 90, time: 90, health: 90, spiritual: 10 }, 50)).toBe(false);
  });

  it("is not fulfilled while a dimension is unscored", () => {
    const status = dayStatus({ financial: 90, social: 90, time: 90, health: 90 }, 50);
    expect(status.fulfilled).toBe(false);
    expect(status.missing).toEqual(["spiritual"]);
  });

  it("counts the sample day from the sketch as 2 of 5", () => {
    const status = dayStatus(sample, 50);
    expect(status.met).toBe(2);
    expect(status.weakest).toEqual({ id: "health", value: 25 });
  });

  it("respects only the counted dimensions", () => {
    expect(isFulfilled({ financial: 60, social: 60 }, 50, ["financial", "social"])).toBe(true);
  });

  it("treats a score equal to the threshold as met", () => {
    expect(isFulfilled({ financial: 50, social: 50, time: 50, health: 50, spiritual: 50 }, 50)).toBe(true);
  });

  it("is never fulfilled with no counted dimensions", () => {
    expect(isFulfilled(sample, 50, [])).toBe(false);
  });
});
