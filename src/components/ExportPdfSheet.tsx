"use client";

import { useId, useState } from "react";
import { listEntries } from "@/db/entries";
import { useDb, useSettings } from "@/db/hooks";
import { formatDay, isDateKey, periodRange, type DateKey } from "@/domain/dates";
import type { ReportKind } from "@/lib/pdf/wealthReport";
import { useToday } from "@/lib/useToday";
import { BottomSheet } from "./BottomSheet";

interface ExportPdfSheetProps {
  open: boolean;
  onClose: () => void;
  initialKind: ReportKind;
  /** A day inside the period to export. */
  initialDate: DateKey;
}

const KINDS: { id: ReportKind; label: string }[] = [
  { id: "day", label: "Daily" },
  { id: "week", label: "Weekly" },
  { id: "month", label: "Monthly" },
];

/** Choose daily, weekly or monthly and a date, then create the PDF on the device. */
export function ExportPdfSheet({ open, onClose, initialKind, initialDate }: ExportPdfSheetProps) {
  return (
    <BottomSheet open={open} onClose={onClose} title="Export PDF">
      {open && <ExportForm key={`${initialKind}-${initialDate}`} initialKind={initialKind} initialDate={initialDate} onDone={onClose} />}
    </BottomSheet>
  );
}

function ExportForm({ initialKind, initialDate, onDone }: { initialKind: ReportKind; initialDate: DateKey; onDone: () => void }) {
  const db = useDb();
  const { settings } = useSettings();
  const today = useToday();
  const [kind, setKind] = useState<ReportKind>(initialKind);
  const [date, setDate] = useState<DateKey>(initialDate);
  const [state, setState] = useState<"idle" | "working" | "error">("idle");
  const dateId = useId();

  const period =
    kind === "day"
      ? { from: date, to: date, label: formatDay(date, "EEEE d MMMM yyyy") }
      : periodRange(kind, date, 0, settings.weekStart);
  const previous = kind === "day" ? null : periodRange(kind, date, -1, settings.weekStart);

  const create = async () => {
    if (!db) return;
    setState("working");
    try {
      const [{ buildWealthReport }, { loadAssets }, { savePdf }] = await Promise.all([
        import("@/lib/pdf/wealthReport"),
        import("@/lib/pdf/common"),
        import("@/lib/pdf/save"),
      ]);
      const [entries, prev, assets] = await Promise.all([
        listEntries(db, period.from, period.to),
        previous ? listEntries(db, previous.from, previous.to) : Promise.resolve([]),
        loadAssets(),
      ]);
      const doc = await buildWealthReport({
        kind,
        ...period,
        entries,
        previous: prev,
        displayName: settings.displayName,
        threshold: settings.threshold,
        counted: settings.counted,
        today,
        assets,
      });
      const suffix = kind === "month" ? period.from.slice(0, 7) : period.from;
      await savePdf(doc, `lifewealth-${kind}-${suffix}.pdf`);
      setState("idle");
      onDone();
    } catch (error) {
      console.error("PDF export failed", error);
      setState("error");
    }
  };

  return (
    <div className="flex flex-col gap-4 pb-2">
      <div role="radiogroup" aria-label="Report" className="grid grid-cols-3 gap-1 rounded-xl bg-surface p-1">
        {KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            role="radio"
            aria-checked={kind === k.id}
            onClick={() => setKind(k.id)}
            className={`h-11 rounded-lg text-sm font-medium ${kind === k.id ? "bg-bg text-fg shadow-sm" : "text-muted"}`}
          >
            {k.label}
          </button>
        ))}
      </div>

      <div>
        <label htmlFor={dateId} className="mb-1 block text-sm text-muted">
          {kind === "day" ? "Day" : `Any day in the ${kind}`}
        </label>
        <input
          id={dateId}
          type="date"
          value={date}
          max={today}
          onChange={(event) => isDateKey(event.target.value) && setDate(event.target.value)}
          className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-base"
        />
        <p className="mt-2 text-sm">
          <span className="text-muted">Report covers: </span>
          <strong>{period.label}</strong>
        </p>
      </div>

      <p className="text-sm text-muted">
        The PDF is created on this device, so it works offline. It includes the chart against the Avg line,
        {kind === "day" ? " each score and your notes." : " fulfilled days, balance, the change from the previous period and a day-by-day table."}
      </p>

      {state === "error" && (
        <p role="alert" className="rounded-xl bg-surface p-3 text-sm text-warning">
          The PDF could not be created. Please try again.
        </p>
      )}

      <button
        type="button"
        onClick={() => void create()}
        disabled={!db || state === "working"}
        className="h-12 w-full rounded-xl bg-accent text-base font-semibold text-accent-fg disabled:opacity-60"
      >
        {state === "working" ? "Creating PDF…" : "Create PDF"}
      </button>
    </div>
  );
}
