import PouchDB from "pouchdb-core";
import memoryAdapter from "pouchdb-adapter-memory";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { exportBackup, importBackup, toCsv } from "./backup";
import { addLink, clearScore, emptyEntry, getEntry, listEntries, removeLink, resolveConflicts, scoresOf, setNote, setScore } from "./entries";
import { getSettings, updateSettings } from "./settings";
import type { Db } from "./types";

PouchDB.plugin(memoryAdapter);

let db: Db;
let counter = 0;

beforeEach(() => {
  counter += 1;
  db = new PouchDB<object>(`test-${counter}`, { adapter: "memory" });
});

afterEach(async () => {
  await db.destroy();
});

describe("entries repository", () => {
  it("creates a day on first score and snaps values to steps of 5", async () => {
    await setScore(db, "2026-12-22", "health", 43, 1000);
    const entry = await getEntry(db, "2026-12-22");
    expect(entry?.scores.health).toEqual({ value: 45, at: 1000 });
    expect(entry?.createdAt).toBe(1000);
  });

  it("updates one dimension without touching the others", async () => {
    await setScore(db, "2026-12-22", "health", 40, 1000);
    await setScore(db, "2026-12-22", "social", 70, 2000);
    await setScore(db, "2026-12-22", "health", 60, 3000);
    const entry = await getEntry(db, "2026-12-22");
    expect(scoresOf(entry)).toEqual({ health: 60, social: 70 });
    expect(entry?.updatedAt).toBe(3000);
  });

  it("clears a score and stores notes", async () => {
    await setScore(db, "2026-12-22", "time", 50);
    await clearScore(db, "2026-12-22", "time");
    await setNote(db, "2026-12-22", "time", "Deep work block");
    await setNote(db, "2026-12-22", "day", "Calm day");
    const entry = await getEntry(db, "2026-12-22");
    expect(entry?.scores.time).toBeUndefined();
    expect(entry?.notes.time).toBe("Deep work block");
    expect(entry?.dayNote).toBe("Calm day");
  });

  it("survives concurrent writes to the same day", async () => {
    await Promise.all([
      setScore(db, "2026-12-22", "financial", 80),
      setScore(db, "2026-12-22", "social", 30),
      setScore(db, "2026-12-22", "time", 60),
    ]);
    expect(scoresOf(await getEntry(db, "2026-12-22"))).toEqual({ financial: 80, social: 30, time: 60 });
  });

  it("lists a date range from the _id index", async () => {
    await setScore(db, "2026-12-20", "health", 40);
    await setScore(db, "2026-12-21", "health", 50);
    await setScore(db, "2026-12-25", "health", 60);
    await updateSettings(db, { displayName: "Alex" });
    const range = await listEntries(db, "2026-12-20", "2026-12-22");
    expect(range.map((e) => e.date)).toEqual(["2026-12-20", "2026-12-21"]);
  });

  it("resolves replication conflicts by merging per dimension", async () => {
    const base = { ...emptyEntry("2026-12-22", 100) };
    // Two devices wrote different revisions of the same day while offline.
    await db.bulkDocs(
      [
        { ...base, _rev: "1-aaa", scores: { financial: { value: 80, at: 100 } }, updatedAt: 100 },
        { ...base, _rev: "1-bbb", scores: { financial: { value: 40, at: 300 }, health: { value: 70, at: 200 } }, updatedAt: 300 },
      ],
      { new_edits: false },
    );
    expect(await resolveConflicts(db, "entry:2026-12-22")).toBe(true);
    const doc = await db.get("entry:2026-12-22", { conflicts: true });
    expect((doc as { _conflicts?: string[] })._conflicts).toBeUndefined();
    expect(scoresOf(await getEntry(db, "2026-12-22"))).toEqual({ financial: 40, health: 70 });
  });
});

describe("settings repository", () => {
  it("returns defaults, then saved values", async () => {
    expect((await getSettings(db)).threshold).toBe(50);
    await updateSettings(db, { threshold: 60, displayName: "Alex" });
    const settings = await getSettings(db);
    expect(settings.threshold).toBe(60);
    expect(settings.displayName).toBe("Alex");
  });

  it("rejects invalid values", async () => {
    await expect(updateSettings(db, { threshold: 52 })).rejects.toThrow();
  });
});

describe("backup", () => {
  it("round-trips export, wipe and import exactly", async () => {
    await setScore(db, "2026-12-21", "social", 35, 1000);
    await setScore(db, "2026-12-22", "health", 25, 2000);
    await setNote(db, "2026-12-22", "day", 'Said "no" twice, felt good', 3000);
    await updateSettings(db, { displayName: "Alex", onboarded: true }, 4000);
    const backup = JSON.parse(JSON.stringify(await exportBackup(db)));

    const fresh = new PouchDB<object>(`restore-${counter}`, { adapter: "memory" });
    const result = await importBackup(fresh, backup, "replace");
    expect(result).toEqual({ added: 2, merged: 0, settingsRestored: true });
    const restored = await exportBackup(fresh);
    expect(restored.entries).toEqual(backup.entries);
    expect(restored.settings).toEqual(backup.settings);
    await fresh.destroy();
  });

  it("merges an import into existing days without losing newer scores", async () => {
    await setScore(db, "2026-12-22", "health", 80, 5000);
    const backup = {
      app: "lifewealth-app",
      format: 1,
      exportedAt: new Date().toISOString(),
      entries: [
        {
          ...emptyEntry("2026-12-22", 1000),
          scores: { health: { value: 20, at: 1000 }, time: { value: 55, at: 1000 } },
        },
      ],
    };
    const result = await importBackup(db, backup, "merge");
    expect(result.merged).toBe(1);
    expect(scoresOf(await getEntry(db, "2026-12-22"))).toEqual({ health: 80, time: 55 });
  });

  it("rejects files from other apps", async () => {
    await expect(importBackup(db, { app: "other", entries: [] })).rejects.toThrow();
  });

  it("writes CSV with escaping and derived columns", async () => {
    await setScore(db, "2026-12-22", "financial", 90);
    await setNote(db, "2026-12-22", "day", "Paid, saved");
    const csv = toCsv(await listEntries(db, "2026-12-22", "2026-12-22"), 50);
    expect(csv).toBe(
      "date,financial,social,time,health,spiritual,day_score,fulfilled,day_note\n" +
        '2026-12-22,90,,,,,90,no,"Paid, saved"\n',
    );
  });
});

describe("life calendar settings", () => {
  it("defaults to 90 years and stores a birth date", async () => {
    expect((await getSettings(db)).lifeYears).toBe(90);
    await updateSettings(db, { birthDate: "1992-03-12", lifeYears: 85 });
    const settings = await getSettings(db);
    expect(settings.birthDate).toBe("1992-03-12");
    expect(settings.lifeYears).toBe(85);
  });

  it("reads settings saved before the life calendar existed", async () => {
    await db.put({
      _id: "settings:user",
      type: "settings",
      displayName: "Alex",
      threshold: 50,
      weekStart: 1,
      theme: "system",
      counted: ["financial", "social", "time", "health", "spiritual"],
      onboarded: true,
      updatedAt: 1,
      schemaVersion: 1,
    });
    const settings = await getSettings(db);
    expect(settings.displayName).toBe("Alex");
    expect(settings.lifeYears).toBe(90);
    expect(settings.birthDate).toBeUndefined();
  });

  it("rejects an invalid birth date", async () => {
    await expect(updateSettings(db, { birthDate: "1992-02-30" })).rejects.toThrow();
  });
});

describe("write ordering", () => {
  it("applies quick successive changes to one area in order", async () => {
    const writes = [95, 80, 75, 60].map((v, i) => setScore(db, "2026-12-22", "financial", v, 1000 + i));
    await Promise.all(writes);
    expect(scoresOf(await getEntry(db, "2026-12-22")).financial).toBe(60);
  });
});

describe("links on a day", () => {
  it("adds valid links once, removes them, and rejects anything else", async () => {
    expect(await addLink(db, "2026-12-22", "instagram.com/p/ABC123/")).toBe(true);
    expect(await addLink(db, "2026-12-22", "https://instagram.com/p/ABC123/")).toBe(false); // duplicate
    expect(await addLink(db, "2026-12-22", "javascript:alert(1)")).toBe(false);
    expect((await getEntry(db, "2026-12-22"))?.links).toEqual(["https://instagram.com/p/ABC123/"]);
    await removeLink(db, "2026-12-22", "https://instagram.com/p/ABC123/");
    expect((await getEntry(db, "2026-12-22"))?.links).toBeUndefined();
  });

  it("caps links at 10 per day", async () => {
    for (let i = 0; i < 12; i += 1) await addLink(db, "2026-12-22", `https://example.com/${i}`);
    expect((await getEntry(db, "2026-12-22"))?.links).toHaveLength(10);
  });

  it("keeps links from both devices when resolving a sync conflict", async () => {
    const base = emptyEntry("2026-12-22", 100);
    await db.bulkDocs(
      [
        { ...base, _rev: "1-aaa", links: ["https://youtu.be/a1"], updatedAt: 100 },
        { ...base, _rev: "1-bbb", links: ["https://youtu.be/b2"], updatedAt: 200 },
      ],
      { new_edits: false },
    );
    await resolveConflicts(db, "entry:2026-12-22");
    expect((await getEntry(db, "2026-12-22"))?.links?.sort()).toEqual(["https://youtu.be/a1", "https://youtu.be/b2"]);
  });

  it("defaults the embed setting to off", async () => {
    expect((await getSettings(db)).autoEmbeds).toBe(false);
  });
});
