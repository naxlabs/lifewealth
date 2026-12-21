"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { scoresOf } from "@/db/entries";
import { useEntries, usePeriods, useSettings } from "@/db/hooks";
import { PeriodEditorSheet } from "./PeriodEditorSheet";
import { boxShades, lifeStats, type LifeUnit } from "@/domain/life";
import { dayScore } from "@/domain/scoring";
import { useToday } from "@/lib/useToday";
import { LifeGrid, LifeLegend } from "./LifeGrid";

const UNITS: { id: LifeUnit; label: string; singular: string }[] = [
  { id: "weeks", label: "Weeks", singular: "week" },
  { id: "months", label: "Months", singular: "month" },
  { id: "years", label: "Years", singular: "year" },
];
const nf = new Intl.NumberFormat("en");

/**
 * Home card: the whole life calendar at a glance, so it can be seen without
 * opening the Life page or exporting. Tracked weeks take their day-score colour.
 */
export function LifeCalendarCard() {
  const today = useToday();
  const { settings, loading } = useSettings();
  const { data: entries } = useEntries("0000-01-01", today);
  const [unit, setUnit] = useState<LifeUnit>("weeks");
  const [boxEditor, setBoxEditor] = useState<number | null>(null);
  const { data: periods } = usePeriods();
  const birth = settings.birthDate;

  const tracked = useMemo(() => {
    if (!birth) return new Map<number, { avg: number; days: number; rated: boolean }>();
    const days = (entries ?? []).map((e) => ({ date: e.date, score: dayScore(scoresOf(e)) }));
    return boxShades(unit, birth, days, periods ?? []);
  }, [entries, unit, birth, periods]);

  if (loading) return null;

  if (!birth) {
    return (
      <section aria-labelledby="life-card-title" className="rounded-2xl border border-line p-4">
        <h2 id="life-card-title" className="font-semibold">
          Your life in weeks
        </h2>
        <p className="mt-1 text-sm text-muted">
          Add your date of birth to see your whole life as a grid of weeks, months or years, right here on Home.
        </p>
        <Link
          href="/life/"
          className="mt-3 flex h-11 w-full items-center justify-center rounded-xl border border-line bg-surface text-sm font-semibold hover:bg-surface-2"
        >
          Set up life calendar
        </Link>
      </section>
    );
  }

  const meta = UNITS.find((u) => u.id === unit)!;
  const stats = lifeStats(unit, birth, settings.lifeYears, today);

  return (
    <section aria-labelledby="life-card-title" className="flex flex-col gap-3 rounded-2xl border border-line p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="life-card-title" className="font-semibold">
          A {settings.lifeYears}-Year Life in <span className="text-danger">{meta.label}</span>
        </h2>
        <Link href="/life/" className="shrink-0 text-sm font-medium text-accent underline-offset-4 hover:underline">
          Open
        </Link>
      </div>

      <div role="tablist" aria-label="Life perspective" className="grid grid-cols-3 gap-1 rounded-xl bg-surface p-1">
        {UNITS.map((u) => (
          <button
            key={u.id}
            role="tab"
            type="button"
            aria-selected={unit === u.id}
            onClick={() => setUnit(u.id)}
            className={`h-9 rounded-lg text-sm font-medium ${unit === u.id ? "bg-bg text-fg shadow-sm" : "text-muted"}`}
          >
            {u.label}
          </button>
        ))}
      </div>

      <div>
        <div className="mb-1 flex justify-between text-sm">
          <span className="text-muted">
            Age {stats.ageYears} · {nf.format(stats.lived)} of {nf.format(stats.total)} {unit} lived
          </span>
          <strong className="tabular-nums">{stats.percent}%</strong>
        </div>
        <div
          className="h-2 overflow-hidden rounded-full bg-surface-2"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={stats.percent}
          aria-label="Share of life lived"
        >
          <div className="h-full rounded-full bg-accent" style={{ width: `${stats.percent}%` }} />
        </div>
      </div>

      <LifeGrid
        unit={unit}
        lifeYears={settings.lifeYears}
        current={stats.current}
        tracked={tracked}
        selected={null}
        onSelect={setBoxEditor}
        label={`Life in ${unit}: ${nf.format(stats.lived)} of ${nf.format(stats.total)} ${unit} lived, ${stats.percent} percent.`}
      />
      <LifeLegend singular={meta.singular} showTracked />
      <p className="text-xs text-muted">Tap a box to see that {meta.singular}: rating, notes, diary and links. Then edit it.</p>
      {boxEditor !== null && (
        <PeriodEditorSheet open onClose={() => setBoxEditor(null)} unit={unit} index={boxEditor} birth={birth} today={today} />
      )}
    </section>
  );
}
