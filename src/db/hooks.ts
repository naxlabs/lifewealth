"use client";

import { useEffect, useRef, useState } from "react";
import type { DateKey } from "@/domain/dates";
import { getEntry, listEntries } from "./entries";
import { getDb, subscribeToChanges } from "./pouch";
import { listPeriods } from "./periods";
import type { EntryDoc, PeriodDoc, Settings } from "./schema";
import { DEFAULT_SETTINGS, getSettings } from "./settings";
import type { Db } from "./types";

export function useDb(): Db | null {
  const [db, setDb] = useState<Db | null>(null);
  useEffect(() => {
    let active = true;
    getDb()
      .then((instance) => active && setDb(instance))
      .catch((error) => console.error("Could not open the local database", error));
    return () => {
      active = false;
    };
  }, []);
  return db;
}

export interface LiveResult<T> {
  data: T | undefined;
  loading: boolean;
}

/**
 * Runs `query` against the local database and re-runs it whenever any
 * document changes (local writes or, later, sync). `key` identifies the query;
 * change it to run a different query.
 */
export function useLiveQuery<T>(key: string, query: (db: Db) => Promise<T>): LiveResult<T> {
  const db = useDb();
  const queryRef = useRef(query);
  const [state, setState] = useState<{ key: string; data: T | undefined }>({ key: "", data: undefined });

  useEffect(() => {
    queryRef.current = query;
  });

  useEffect(() => {
    if (!db) return;
    let active = true;
    const run = () => {
      queryRef
        .current(db)
        .then((data) => active && setState({ key, data }))
        .catch((error) => console.error(`Query "${key}" failed`, error));
    };
    run();
    const unsubscribe = subscribeToChanges(db, run);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [db, key]);

  const fresh = state.key === key;
  return { data: fresh ? state.data : undefined, loading: !fresh };
}

export function useSettings(): { settings: Settings; loading: boolean } {
  const { data, loading } = useLiveQuery("settings", getSettings);
  return { settings: data ?? DEFAULT_SETTINGS, loading };
}

export function useEntry(date: DateKey): LiveResult<EntryDoc | null> {
  return useLiveQuery(`entry:${date}`, async (db) => (await getEntry(db, date)) ?? null);
}

export function useEntries(from: DateKey, to: DateKey): LiveResult<EntryDoc[]> {
  return useLiveQuery(`entries:${from}:${to}`, (db) => listEntries(db, from, to));
}

export function usePeriods(): LiveResult<PeriodDoc[]> {
  return useLiveQuery("periods", (db) => listPeriods(db));
}
