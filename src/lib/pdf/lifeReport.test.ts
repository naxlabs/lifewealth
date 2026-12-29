import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { boxAverages, type LifeUnit } from "@/domain/life";
import { rangeKeys } from "@/domain/dates";
import { buildLifeReport } from "./lifeReport";

const assets = {
  icon: new Uint8Array(readFileSync("public/icons/icon-192.png")),
  makerLogo: new Uint8Array(readFileSync("public/brand/naxlabs.png")),
};

describe("buildLifeReport", () => {
  it.each(["weeks", "months", "years"] as const)("fits life in %s on one A4 page", async (unit: LifeUnit) => {
    const days = rangeKeys("2026-06-01", "2026-12-22").map((date, i) => ({ date, score: 30 + (i % 7) * 10 }));
    const doc = await buildLifeReport({
      unit,
      birthDate: "1992-03-12",
      lifeYears: 90,
      today: "2026-12-22",
      displayName: "Alex",
      tracked: boxAverages(unit, "1992-03-12", days),
      assets,
    });
    expect(doc.getNumberOfPages()).toBe(1);
    const bytes = new Uint8Array(doc.output("arraybuffer"));
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
    if (process.env.WRITE_PDF) writeFileSync(`/tmp/life-${unit}.pdf`, bytes);
  });
});
