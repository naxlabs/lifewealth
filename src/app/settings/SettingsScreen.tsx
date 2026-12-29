"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { exportBackup, importBackup, toCsv } from "@/db/backup";
import { listEntries } from "@/db/entries";
import { useDb, useSettings } from "@/db/hooks";
import type { Theme } from "@/db/schema";
import { updateSettings } from "@/db/settings";
import { Brand } from "@/components/Brand";
import { InstallSettingsRow } from "@/components/InstallPrompt";
import { PrivacyPromise } from "@/components/PrivacyPromise";
import { appVersion, site } from "@/config/site";
import { todayKey } from "@/domain/dates";
import { downloadFile, isStoragePersisted, requestPersistentStorage } from "@/lib/device";

export function SettingsScreen() {
  const db = useDb();
  const { settings, loading } = useSettings();
  const [message, setMessage] = useState<string | null>(null);
  const [persisted, setPersisted] = useState<boolean | undefined>(undefined);
  const fileRef = useRef<HTMLInputElement>(null);
  const nameId = useId();
  const thresholdId = useId();
  const weekId = useId();
  const themeId = useId();

  useEffect(() => {
    void isStoragePersisted().then(setPersisted);
  }, []);

  if (!db || loading) return <div className="pt-2 text-muted">Loading…</div>;

  const save = (patch: Parameters<typeof updateSettings>[1]) =>
    updateSettings(db, patch).catch(() => setMessage("That value could not be saved."));

  const exportJson = async () => {
    const backup = await exportBackup(db);
    downloadFile(`lifewealth-${todayKey()}.json`, JSON.stringify(backup, null, 2), "application/json");
    setMessage(`Exported ${backup.entries.length} days.`);
  };

  const exportCsv = async () => {
    const entries = await listEntries(db, "0000-01-01", "9999-12-31");
    downloadFile(`lifewealth-${todayKey()}.csv`, toCsv(entries, settings.threshold), "text/csv");
    setMessage(`Exported ${entries.length} days.`);
  };

  const importJson = async (file: File) => {
    try {
      const result = await importBackup(db, JSON.parse(await file.text()), "merge");
      setMessage(`Imported: ${result.added} new days, ${result.merged} merged. Newer scores were kept.`);
    } catch {
      setMessage(`This file is not a ${site.name} backup, so nothing was changed.`);
    }
  };

  return (
    <div className="flex flex-col gap-6 lg:max-w-2xl">
      <header className="pt-2">
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
      </header>

      {message && (
        <p role="status" className="rounded-xl bg-accent-soft p-3 text-sm">
          {message}
        </p>
      )}

      <Section title="Profile">
        <label htmlFor={nameId} className="mb-1 block text-sm text-muted">
          Name shown as Wealth (Name · Today)
        </label>
        <input
          id={nameId}
          defaultValue={settings.displayName}
          maxLength={40}
          autoComplete="given-name"
          enterKeyHint="done"
          onBlur={(event) => void save({ displayName: event.target.value.trim() })}
          className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-base"
        />
      </Section>

      <Section title="Rules">
        <ThresholdField id={thresholdId} value={settings.threshold} onCommit={(threshold) => void save({ threshold })} />
        <label htmlFor={weekId} className="mt-4 mb-1 block text-sm text-muted">
          Week starts on
        </label>
        <select
          id={weekId}
          value={settings.weekStart}
          onChange={(event) => void save({ weekStart: Number(event.target.value) === 0 ? 0 : 1 })}
          className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-base"
        >
          <option value={1}>Monday</option>
          <option value={0}>Sunday</option>
        </select>
      </Section>

      <Section title="Appearance">
        <label htmlFor={themeId} className="mb-1 block text-sm text-muted">
          Theme
        </label>
        <select
          id={themeId}
          value={settings.theme}
          onChange={(event) => void save({ theme: event.target.value as Theme })}
          className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-base"
        >
          <option value="system">Match device</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </Section>

      <Section title="Life Diary">
        <label className="flex min-h-11 items-start justify-between gap-4">
          <span>
            <span className="block text-sm font-medium">Load social posts automatically</span>
            <span className="block text-sm text-muted">
              Off: posts load only when you tap Show post. On: they load as you scroll. Either way, the platform (for
              example Instagram or YouTube) sees your IP address when a post loads.
            </span>
          </span>
          <input
            type="checkbox"
            checked={settings.autoEmbeds}
            onChange={(event) => void save({ autoEmbeds: event.target.checked })}
            className="mt-1 size-5 shrink-0 accent-[var(--accent)]"
          />
        </label>
      </Section>

      <Section title="App">
        <InstallSettingsRow />
      </Section>

      <Section title="Your data">
        <div className="mb-4">
          <PrivacyPromise compact />
        </div>
        <p className="mb-3 text-sm text-muted">
          Everything stays on this device. Export a backup now and then; browsers can clear data from sites that are not
          installed.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => void exportJson()}>Export JSON</Button>
          <Button onClick={() => void exportCsv()}>Export CSV</Button>
          <Button onClick={() => fileRef.current?.click()} className="col-span-2">
            Import backup (JSON)
          </Button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void importJson(file);
            event.target.value = "";
          }}
        />
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-surface p-3">
          <p className="text-sm">
            Protected from automatic clean-up:{" "}
            <strong>{persisted === undefined ? "unknown" : persisted ? "yes" : "no"}</strong>
          </p>
          {persisted === false && (
            <button
              type="button"
              onClick={() => void requestPersistentStorage().then(setPersisted)}
              className="h-11 shrink-0 rounded-lg px-3 text-sm font-semibold text-accent"
            >
              Protect
            </button>
          )}
        </div>
      </Section>

      <div className="flex flex-col items-center gap-3 pt-2">
        <Brand />
        <p className="text-center text-xs text-muted">
          {site.name} {appVersion} · works offline · no tracking
        </p>
        <p className="flex flex-wrap justify-center gap-x-4 text-xs">
          <a href={site.sourceUrl} target="_blank" rel="noopener" className="py-2 text-accent underline-offset-2 hover:underline">
            Source code ({site.license})
          </a>
          <a href="/third-party-notices.txt" target="_blank" className="py-2 text-accent underline-offset-2 hover:underline">
            Third-party licenses
          </a>
        </p>
      </div>
    </div>
  );
}

function ThresholdField({ id, value, onCommit }: { id: string; value: number; onCommit: (value: number) => void }) {
  const [draft, setDraft] = useState(value);
  return (
    <>
      <label htmlFor={id} className="mb-1 flex justify-between text-sm text-muted">
        <span>Avg line (every area must reach it for a fulfilled day)</span>
        <span className="font-semibold text-fg tabular-nums">{draft}</span>
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        step={5}
        value={draft}
        onChange={(event) => setDraft(Number(event.target.value))}
        onPointerUp={() => onCommit(draft)}
        onKeyUp={() => onCommit(draft)}
        onBlur={() => draft !== value && onCommit(draft)}
        className="h-11 w-full"
      />
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-2 text-sm font-semibold tracking-wide text-muted uppercase">{title}</h2>
      <div className="rounded-2xl border border-line p-4">{children}</div>
    </section>
  );
}

function Button({ onClick, children, className = "" }: { onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-12 rounded-xl border border-line bg-surface text-sm font-semibold hover:bg-surface-2 ${className}`}
    >
      {children}
    </button>
  );
}
