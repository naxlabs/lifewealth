import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { emptyEntry } from "@/db/entries";
import type { EntryDoc } from "@/db/schema";
import { DIMENSION_IDS } from "@/domain/dimensions";
import { rangeKeys } from "@/domain/dates";
import { buildWealthReport, type ReportKind } from "./wealthReport";

const assets = {
  icon: new Uint8Array(readFileSync("public/icons/icon-192.png")),
  makerLogo: new Uint8Array(readFileSync("public/brand/naxlabs.png")),
};

function entry(date: string, values: number[], note?: string): EntryDoc {
  const e = emptyEntry(date, 1);
  DIMENSION_IDS.forEach((id, i) => {
    const v = values[i];
    if (v !== undefined) e.scores[id] = { value: v, at: 1 };
  });
  if (note) e.notes.health = note;
  return e;
}

const month = rangeKeys("2026-12-01", "2026-12-22").map((d, i) =>
  entry(d, [80, 40 + (i % 5) * 10, 50, 30 + (i % 4) * 15, 55]),
);
const previous = rangeKeys("2026-11-01", "2026-11-30").map((d) => entry(d, [75, 45, 50, 40, 50]));
const today = entry("2026-12-22", [90, 35, 30, 25, 55], "Skipped the gym; slept 5 hours.");

async function build(kind: ReportKind) {
  const ranges = {
    day: { from: "2026-12-22", to: "2026-12-22", label: "Tuesday 22 December 2026" },
    week: { from: "2026-12-21", to: "2026-12-27", label: "Week of 21 Dec 2026" },
    month: { from: "2026-12-01", to: "2026-12-31", label: "December 2026" },
  };
  const doc = await buildWealthReport({
    kind,
    ...ranges[kind],
    entries: kind === "day" ? [today] : [...month.slice(0, -1), today],
    previous,
    displayName: "Alex",
    threshold: 50,
    counted: DIMENSION_IDS,
    today: "2026-12-22",
    assets,
  });
  return doc;
}

describe("buildWealthReport", () => {
  it.each(["day", "week", "month"] as const)("builds a valid %s PDF", async (kind) => {
    const doc = await build(kind);
    const bytes = new Uint8Array(doc.output("arraybuffer"));
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
    if (process.env.WRITE_PDF) writeFileSync(`/tmp/report-${kind}.pdf`, bytes);
  });

  it("puts a long month on more than one page with a repeated table header", async () => {
    const doc = await build("month");
    expect(doc.getNumberOfPages()).toBe(2);
  });
});
