import { describe, expect, it } from "vitest";
import { shiftKey } from "./dates";
import { buildGrid } from "./heatmap";

describe("buildGrid", () => {
  it("covers a year in 53 Monday-first weeks with today in the last column", () => {
    const to = "2026-12-22"; // Tuesday
    const { weeks } = buildGrid(shiftKey(to, -364), to, 1);
    expect(weeks).toHaveLength(53);
    const last = weeks.at(-1)!;
    expect(last[0]).toBe("2026-12-21"); // Monday
    expect(last[1]).toBe(to);
    expect(last.slice(2).every((d) => d === null)).toBe(true);
  });

  it("starts Sunday-first weeks on Sunday", () => {
    const { weeks } = buildGrid("2026-12-01", "2026-12-22", 0);
    expect(weeks[0]?.[0]).toBe(null); // Sun 29 Nov is outside the range
    expect(weeks[0]?.[2]).toBe("2026-12-01"); // Tuesday
  });

  it("labels months on the column holding the 1st", () => {
    const { months, weeks } = buildGrid("2026-10-01", "2026-12-22", 1);
    expect(months.map((m) => m.label)).toEqual(["Oct", "Nov", "Dec"]);
    const dec = months.find((m) => m.label === "Dec")!;
    expect(weeks[dec.col]).toContain("2026-12-01");
  });
});
