"use client";

import { useState } from "react";
import { ExportPdfSheet } from "@/components/ExportPdfSheet";
import { ChevronLeft, ChevronRight } from "@/components/Icons";
import { WealthChart } from "@/components/WealthChart";
import { scoresOf } from "@/db/entries";
import { useEntries, useSettings } from "@/db/hooks";
import { balanceIndex, changeVs, fulfilledCount, periodAverages } from "@/domain/aggregates";
import { daysBetween, periodRange, type PeriodKind } from "@/domain/dates";
import { DIMENSIONS } from "@/domain/dimensions";
import { useToday } from "@/lib/useToday";

const KINDS: { id: PeriodKind; label: string }[] = [
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
  { id: "year", label: "Year" },
];

export function InsightsScreen() {
  const today = useToday();
  const { settings } = useSettings();
  const [kind, setKind] = useState<PeriodKind>("week");
  const [offset, setOffset] = useState(0);
  const [exporting, setExporting] = useState(false);

  const current = periodRange(kind, today, offset, settings.weekStart);
  const previous = periodRange(kind, today, offset - 1, settings.weekStart);
  const end = current.to < today ? current.to : today;
  const { data: entries } = useEntries(previous.from, end);

  const toDays = (from: string, to: string) =>
    (entries ?? []).filter((e) => e.date >= from && e.date <= to).map((e) => ({ date: e.date, scores: scoresOf(e) }));
  const days = toDays(current.from, end);
  const before = toDays(previous.from, previous.to);

  const averages = periodAverages(days);
  const change = changeVs(averages, periodAverages(before));
  const elapsed = Math.max(0, daysBetween(current.from, end) + 1);
  const fulfilled = fulfilledCount(days, settings.threshold, settings.counted);
  const balance = balanceIndex(averages);

  return (
    <div className="flex flex-col gap-4 lg:max-w-2xl">
      <header className="pt-2">
        <h1 className="text-2xl font-bold tracking-tight">Insights</h1>
      </header>

      <div role="tablist" aria-label="Period" className="grid grid-cols-3 gap-1 rounded-xl bg-surface p-1">
        {KINDS.map((k) => (
          <button
            key={k.id}
            role="tab"
            type="button"
            aria-selected={kind === k.id}
            onClick={() => {
              setKind(k.id);
              setOffset(0);
            }}
            className={`h-10 rounded-lg text-sm font-medium ${kind === k.id ? "bg-bg text-fg shadow-sm" : "text-muted"}`}
          >
            {k.label}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setOffset(offset - 1)}
          className="grid size-11 place-items-center rounded-full hover:bg-surface"
          aria-label={`Previous ${kind}`}
        >
          <ChevronLeft />
        </button>
        <p className="font-semibold" aria-live="polite">
          {current.label}
        </p>
        <button
          type="button"
          onClick={() => setOffset(offset + 1)}
          disabled={offset >= 0}
          className="grid size-11 place-items-center rounded-full hover:bg-surface disabled:opacity-30"
          aria-label={`Next ${kind}`}
        >
          <ChevronRight />
        </button>
      </div>

      <ExportPdfSheet
        open={exporting}
        onClose={() => setExporting(false)}
        initialKind={kind === "week" ? "week" : "month"}
        initialDate={end}
      />

      <WealthChart values={averages} threshold={settings.threshold} label={`Average scores, ${current.label}`} valueCaption="average" />

      <section className="grid grid-cols-3 gap-2" aria-label="Summary">
        <Stat label="Fulfilled" value={`${fulfilled} of ${elapsed}`} unit="days" />
        <Stat label="Balance" value={balance === undefined ? "–" : balance.toFixed(2)} unit="1.00 = even" />
        <Stat label="Logged" value={String(days.filter((d) => Object.keys(d.scores).length > 0).length)} unit="days" />
      </section>

      <section aria-labelledby="change-title" className="rounded-2xl border border-line">
        <h2 id="change-title" className="px-4 pt-3 font-semibold">
          Change vs previous {kind}
        </h2>
        <ul className="divide-y divide-line">
          {DIMENSIONS.map((dim) => {
            const delta = change[dim.id];
            const tone = delta === undefined || delta === 0 ? "text-muted" : delta > 0 ? "text-accent" : "text-warning";
            return (
              <li key={dim.id} className="flex items-center justify-between px-4 py-3">
                <span>{dim.label}</span>
                <span className={`font-semibold tabular-nums ${tone}`}>
                  {delta === undefined ? "–" : `${delta > 0 ? "▲ +" : delta < 0 ? "▼ " : ""}${delta}`}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <button
        type="button"
        onClick={() => setExporting(true)}
        className="h-12 w-full rounded-xl border border-line bg-surface text-sm font-semibold hover:bg-surface-2"
      >
        Export PDF (daily, weekly or monthly)
      </button>
    </div>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="text-xl font-bold tabular-nums">{value}</p>
      <p className="text-xs text-muted">{unit}</p>
    </div>
  );
}
