import PouchDB from "pouchdb-core";
import memoryAdapter from "pouchdb-adapter-memory";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { exportBackup, importBackup } from "./backup";
import {
  addPeriodLink,
  clearPeriodScore,
  deletePeriod,
  getPeriod,
  listPeriods,
  removePeriodLink,
  setPeriodNote,
  setPeriodScore,
} from "./periods";
import type { Db } from "./types";

PouchDB.plugin(memoryAdapter);

let db: Db;
let n = 0;
beforeEach(() => {
  n += 1;
  db = new PouchDB<object>(`periods-${n}`, { adapter: "memory" });
});
afterEach(async () => {
  await db.destroy();
});

const week = { unit: "weeks" as const, from: "2024-03-14", to: "2024-03-20" };
const year = { unit: "years" as const, from: "2024-03-12", to: "2025-03-11" };

describe("period ratings", () => {
  it("rates a week area by area, with notes and links", async () => {
    await setPeriodScore(db, week, "health", 72, 1000);
    await setPeriodScore(db, week, "social", 40, 1001);
    await setPeriodNote(db, week, "health", "Ran three times");
    await setPeriodNote(db, week, "period", "Moved to a new flat.");
    expect(await addPeriodLink(db, week, "instagram.com/p/ABC123/")).toBe(true);
    const doc = await getPeriod(db, "weeks", "2024-03-14");
    expect(doc?.scores).toEqual({ health: { value: 70, at: 1000 }, social: { value: 40, at: 1001 } });
    expect(doc?.notes.health).toBe("Ran three times");
    expect(doc?.note).toBe("Moved to a new flat.");
    expect(doc?.links).toEqual(["https://instagram.com/p/ABC123/"]);
  });

  it("keeps units apart and lists them by unit", async () => {
    await setPeriodScore(db, week, "time", 50);
    await setPeriodScore(db, year, "time", 80);
    expect((await listPeriods(db, "weeks")).map((p) => p.unit)).toEqual(["weeks"]);
    expect(await listPeriods(db)).toHaveLength(2);
  });

  it("removes a rating once everything in it is cleared", async () => {
    await setPeriodScore(db, week, "time", 50);
    await addPeriodLink(db, week, "https://youtu.be/abc");
    await clearPeriodScore(db, week, "time");
    expect(await getPeriod(db, "weeks", week.from)).toBeDefined();
    await removePeriodLink(db, week, "https://youtu.be/abc");
    expect(await getPeriod(db, "weeks", week.from)).toBeUndefined();
  });

  it("deletes a whole rating", async () => {
    await setPeriodScore(db, year, "financial", 60);
    await deletePeriod(db, "years", year.from);
    expect(await listPeriods(db)).toHaveLength(0);
  });

  it("applies quick successive changes in order", async () => {
    await Promise.all([90, 70, 50, 30].map((v, i) => setPeriodScore(db, week, "health", v, 2000 + i)));
    expect((await getPeriod(db, "weeks", week.from))?.scores.health?.value).toBe(30);
  });

  it("is included in backups and restored", async () => {
    await setPeriodScore(db, week, "health", 70, 1000);
    await setPeriodNote(db, year, "period", "A big year", 1000);
    const backup = JSON.parse(JSON.stringify(await exportBackup(db)));
    expect(backup.periods).toHaveLength(2);

    const fresh = new PouchDB<object>(`periods-restore-${n}`, { adapter: "memory" });
    const result = await importBackup(fresh, backup, "merge");
    expect(result.added).toBe(2);
    expect((await listPeriods(fresh)).map((p) => p._id).sort()).toEqual(
      ["period:weeks:2024-03-14", "period:years:2024-03-12"].sort(),
    );
    await fresh.destroy();
  });
});
