import { describe, expect, it } from "vitest";
import { isValidScore, levelLabel, normalizeScore, scoreToLevel } from "./levels";

describe("scoreToLevel", () => {
  it.each([
    [0, 0],
    [19, 0],
    [20, 1],
    [39, 1],
    [40, 2],
    [59, 2],
    [60, 3],
    [79, 3],
    [80, 4],
    [100, 4],
  ])("score %i is level %i", (score, level) => {
    expect(scoreToLevel(score)).toBe(level);
  });

  it("returns -1 when not logged", () => {
    expect(scoreToLevel(undefined)).toBe(-1);
    expect(scoreToLevel(Number.NaN)).toBe(-1);
  });
});

describe("levelLabel", () => {
  it("names each level", () => {
    expect(levelLabel(undefined)).toBe("Not scored");
    expect(levelLabel(10)).toBe("Neglected");
    expect(levelLabel(25)).toBe("Low");
    expect(levelLabel(50)).toBe("Fair");
    expect(levelLabel(70)).toBe("Good");
    expect(levelLabel(95)).toBe("Thriving");
  });
});

describe("normalizeScore", () => {
  it("snaps to steps of 5 and clamps to 0..100", () => {
    expect(normalizeScore(42)).toBe(40);
    expect(normalizeScore(43)).toBe(45);
    expect(normalizeScore(-10)).toBe(0);
    expect(normalizeScore(140)).toBe(100);
    expect(normalizeScore(Number.NaN)).toBe(0);
  });
});

describe("isValidScore", () => {
  it("accepts only integer steps of 5 in range", () => {
    expect(isValidScore(0)).toBe(true);
    expect(isValidScore(55)).toBe(true);
    expect(isValidScore(100)).toBe(true);
    expect(isValidScore(52)).toBe(false);
    expect(isValidScore(105)).toBe(false);
    expect(isValidScore("50")).toBe(false);
  });
});
