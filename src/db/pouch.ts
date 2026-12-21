"use client";

import { SCHEMA_VERSION } from "./schema";
import { isNotFound, type Db } from "./types";

/**
 * Client-only PouchDB singleton. PouchDB needs IndexedDB, so it is loaded with
 * a dynamic import and never runs during the static build.
 */
const DB_NAME = "lifewealth";
const SCHEMA_DOC = "_local/schema";

let dbPromise: Promise<Db> | null = null;

async function migrate(db: Db): Promise<void> {
  let version = 0;
  let rev: string | undefined;
  try {
    const doc = await db.get<{ version: number }>(SCHEMA_DOC);
    version = doc.version;
    rev = doc._rev;
  } catch (error) {
    if (!isNotFound(error)) throw error;
  }
  if (version === SCHEMA_VERSION) return;
  // Future migrations run here in order: if (version < 2) { ... }
  await db.put({ _id: SCHEMA_DOC, ...(rev ? { _rev: rev } : {}), version: SCHEMA_VERSION });
}

export function getDb(): Promise<Db> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("PouchDB is only available in the browser"));
  }
  dbPromise ??= import("pouchdb-browser").then(async ({ default: PouchDB }) => {
    const db = new PouchDB<object>(DB_NAME, { auto_compaction: true });
    await migrate(db);
    return db;
  });
  return dbPromise;
}

type Listener = () => void;
const listeners = new Set<Listener>();
let feed: PouchDB.Core.Changes<object> | null = null;

/** One shared live changes feed; every subscribed query re-runs when any document changes. */
export function subscribeToChanges(db: Db, listener: Listener): () => void {
  listeners.add(listener);
  feed ??= db
    .changes({ since: "now", live: true })
    .on("change", () => listeners.forEach((l) => l()))
    .on("error", (error) => console.error("PouchDB changes feed failed", error));
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && feed) {
      feed.cancel();
      feed = null;
    }
  };
}
