"use client";

import { useMemo, useState } from "react";
import { DayDetail } from "@/components/DayDetail";
import { HeatmapGrid, HeatmapLegend } from "@/components/HeatmapGrid";
import { firstEntryDate, scoresOf } from "@/db/entries";
import { useEntries, useLiveQuery, useSettings } from "@/db/hooks";
import { shiftKey, type DateKey } from "@/domain/dates";
import { DIMENSIONS, getDimension, type DimensionId } from "@/domain/dimensions";
import { buildGrid } from "@/domain/heatmap";
import { scoreToLevel, type LevelOrEmpty } from "@/domain/levels";
import { dayScore, isFulfilled } from "@/domain/scoring";
import { currentStreak, longestStreak } from "@/domain/streaks";
import { useToday } from "@/lib/useToday";

type Filter = "all" | "fulfilled" | DimensionId;

export function HeatmapScreen() {
  const today = useToday();
  const { settings } = useSettings();
  const { data: entries } = useEntries("0000-01-01", today);
  const { data: first } = useLiveQuery("first-entry", firstEntryDate);
  const [filter, setFilter] = useState<Filter>("all");
  const [period, setPeriod] = useState<"last" | number>("last");
  const [selected, setSelected] = useState<DateKey | null>(null);

  const byDate = useMemo(() => new Map((entries ?? []).map((e) => [e.date, e])), [entries]);
  const { threshold, counted, weekStart } = settings;

  const from = period === "last" ? shiftKey(today, -364) : `${period}-01-01`;
  const to = period === "last" ? today : `${period}-12-31` < today ? `${period}-12-31` : today;
  const grid = useMemo(() => buildGrid(from, to, weekStart), [from, to, weekStart]);

  const fulfilledDays = useMemo(() => {
    const set = new Set<DateKey>();
    for (const entry of entries ?? []) {
      if (isFulfilled(scoresOf(entry), threshold, counted)) set.add(entry.date);
    }
    return set;
  }, [entries, threshold, counted]);
  const loggedDays = useMemo(
    () => new Set((entries ?? []).filter((e) => Object.keys(e.scores).length > 0).map((e) => e.date)),
    [entries],
  );

  const fulfilledInRange = [...fulfilledDays].filter((d) => d >= from && d <= to).length;
  const thisYear = Number(today.slice(0, 4));
  const firstYear = first ? Number(first.slice(0, 4)) : thisYear;
  const years = Array.from({ length: thisYear - firstYear + 1 }, (_, i) => thisYear - i);
  const hue = filter === "all" || filter === "fulfilled" ? undefined : getDimension(filter).hue;

  const levelOf = (date: DateKey): LevelOrEmpty => {
    const entry = byDate.get(date);
    if (!entry) return -1;
    const scores = scoresOf(entry);
    if (filter === "all") return scoreToLevel(dayScore(scores));
    if (filter === "fulfilled") return Object.keys(scores).length === 0 ? -1 : fulfilledDays.has(date) ? 4 : 0;
    return scoreToLevel(scores[filter]);
  };

  const describe = (date: DateKey): string => {
    const entry = byDate.get(date);
    if (!entry) return "not logged";
    const scores = scoresOf(entry);
    const fulfilled = fulfilledDays.has(date) ? ", fulfilled" : "";
    if (filter === "all" || filter === "fulfilled") return `day score ${dayScore(scores) ?? "none"}${fulfilled}`;
    return `${getDimension(filter).label} ${scores[filter] ?? "not scored"}${fulfilled}`;
  };

  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "fulfilled", label: "Fulfilled" },
    ...DIMENSIONS.map((d) => ({ id: d.id as Filter, label: d.id === "spiritual" ? "Spiritual" : d.label })),
  ];

  return (
    <div className="flex flex-col gap-4">
      <header className="pt-2">
        <h1 className="text-2xl font-bold tracking-tight">Heatmap</h1>
        <p className="text-muted">
          <strong className="text-fg tabular-nums">{fulfilledInRange}</strong> fulfilled{" "}
          {fulfilledInRange === 1 ? "day" : "days"} {period === "last" ? "in the last year" : `in ${period}`}
        </p>
      </header>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Show">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            aria-pressed={filter === f.id}
            className={`h-10 shrink-0 rounded-full border px-4 text-sm font-medium ${
              filter === f.id ? "border-accent bg-accent-soft text-fg" : "border-line text-muted hover:text-fg"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <HeatmapGrid
        grid={grid}
        weekStart={weekStart}
        levelOf={levelOf}
        describe={describe}
        hue={hue}
        focusDate={to}
        onSelect={setSelected}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm text-muted">
          Period
          <select
            value={period}
            onChange={(event) => setPeriod(event.target.value === "last" ? "last" : Number(event.target.value))}
            className="h-10 rounded-lg border border-line bg-surface px-2 text-fg"
          >
            <option value="last">Last 12 months</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
        <HeatmapLegend hue={hue} />
      </div>

      <section aria-label="Streaks" className="grid grid-cols-3 gap-2">
        <Stat label="Current streak" value={currentStreak(fulfilledDays, today)} unit="fulfilled days" />
        <Stat label="Longest streak" value={longestStreak(fulfilledDays)} unit="fulfilled days" />
        <Stat label="Logging streak" value={currentStreak(loggedDays, today)} unit="days logged" />
      </section>

      <DayDetail
        date={selected}
        entry={selected ? byDate.get(selected) : undefined}
        threshold={threshold}
        counted={counted}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}

function Stat({ label, value, unit }: { label: string; value: number; unit: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="text-2xl font-bold tabular-nums">{value}</p>
      <p className="text-xs text-muted">{unit}</p>
    </div>
  );
}
