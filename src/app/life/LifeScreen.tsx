"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BottomSheet } from "@/components/BottomSheet";
import { LifeGrid, LifeLegend } from "@/components/LifeGrid";
import { LifeSetup, type LifeSetupValues } from "@/components/LifeSetup";
import { scoresOf } from "@/db/entries";
import { useDb, useEntries, usePeriods, useSettings } from "@/db/hooks";
import { updateSettings } from "@/db/settings";
import { formatDay } from "@/domain/dates";
import { boxRange, boxShades, lifeStats, type LifeUnit } from "@/domain/life";
import { PeriodEditorSheet } from "@/components/PeriodEditorSheet";
import { site } from "@/config/site";
import { ChevronLeft, ChevronRight } from "@/components/Icons";
import { levelLabel, scoreToLevel } from "@/domain/levels";
import { dayScore } from "@/domain/scoring";
import { levelFill } from "@/lib/colors";
import { useToday } from "@/lib/useToday";

const UNITS: { id: LifeUnit; label: string; singular: string }[] = [
  { id: "weeks", label: "Weeks", singular: "week" },
  { id: "months", label: "Months", singular: "month" },
  { id: "years", label: "Years", singular: "year" },
];

const number = new Intl.NumberFormat("en");

export function LifeScreen() {
  const db = useDb();
  const today = useToday();
  const { settings, loading } = useSettings();
  const { data: entries } = useEntries("0000-01-01", today);
  const [unit, setUnit] = useState<LifeUnit>("weeks");
  const [showTracked, setShowTracked] = useState(true);
  const [selected, setSelected] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [boxEditor, setBoxEditor] = useState<number | null>(null);
  const { data: periods } = usePeriods();

  const save = (values: LifeSetupValues) => {
    if (!db) return;
    void updateSettings(db, {
      birthDate: values.birthDate,
      lifeYears: values.lifeYears,
      ...(values.displayName ? { displayName: values.displayName } : {}),
    });
    setEditing(false);
    setSelected(null);
  };

  const birth = settings.birthDate;
  const days = useMemo(() => (entries ?? []).map((e) => ({ date: e.date, score: dayScore(scoresOf(e)) })), [entries]);
  // Box colours: your rating of the period, otherwise the average of tracked days.
  const tracked = useMemo(() => (birth ? boxShades(unit, birth, days, periods ?? []) : new Map()), [unit, birth, days, periods]);

  if (loading || !db) return <div className="pt-2 text-muted">Loading…</div>;

  if (!birth) {
    return (
      <div className="flex flex-col gap-4 pt-2 lg:max-w-xl">
        <header>
          <h1 className="text-2xl font-bold tracking-tight">Your life in weeks</h1>
          <p className="mt-1 text-muted">
            See your whole life on one page: every week, month or year as a box. Lived boxes fill in, and the weeks you
            track in {site.name} take the colour of your day scores.
          </p>
        </header>
        <div className="rounded-2xl border border-line p-4">
          <LifeSetup
            initial={{ lifeYears: settings.lifeYears, displayName: settings.displayName }}
            today={today}
            submitLabel="Show my life"
            onSubmit={save}
          />
        </div>
      </div>
    );
  }

  const meta = UNITS.find((u) => u.id === unit)!;
  const stats = lifeStats(unit, birth, settings.lifeYears, today);
  const focus = selected ?? stats.current;
  const name = settings.displayName;

  const detail = (() => {
    if (focus < 0 || focus >= stats.total) return null;
    const { from, to } = boxRange(unit, birth, focus);
    const t = tracked.get(focus);
    const state = focus < stats.current ? "Lived" : focus === stats.current ? `This ${meta.singular}` : "Ahead";
    const age = unit === "years" ? focus : unit === "months" ? Math.floor(focus / 12) : Math.floor(focus / 52);
    const position =
      unit === "weeks" ? `week ${(focus % 52) + 1} of 52` : unit === "months" ? `month ${(focus % 12) + 1} of 12` : "";
    const notes = (entries ?? [])
      .filter((e) => e.date >= from && e.date <= to)
      .reduce((sum, e) => sum + (e.dayNote?.trim() ? 1 : 0) + Object.values(e.notes).filter((n) => n?.trim()).length, 0);
    return { from, to, t, state, age, position, notes };
  })();

  const exportPdf = async () => {
    setExporting(true);
    try {
      const [{ buildLifeReport }, { loadAssets }, { savePdf }] = await Promise.all([
        import("@/lib/pdf/lifeReport"),
        import("@/lib/pdf/common"),
        import("@/lib/pdf/save"),
      ]);
      const doc = await buildLifeReport({
        unit,
        birthDate: birth,
        lifeYears: settings.lifeYears,
        today,
        displayName: name,
        tracked: showTracked ? tracked : null,
        assets: await loadAssets(),
      });
      await savePdf(doc, `lifewealth-life-in-${unit}.pdf`);
    } catch (error) {
      console.error("Life PDF export failed", error);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 lg:max-w-3xl">
      <header className="flex items-start justify-between gap-3 pt-2">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">
            A {settings.lifeYears}-Year Human Life in <span className="text-danger">{meta.label}</span>
          </h1>
          <p className="text-sm text-muted">
            {name ? `${name} · ` : ""}born {formatDay(birth, "d MMMM yyyy")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="h-11 shrink-0 rounded-lg px-3 text-sm font-medium text-accent hover:bg-surface"
        >
          Edit
        </button>
      </header>

      <div role="tablist" aria-label="Perspective" className="grid grid-cols-3 gap-1 rounded-xl bg-surface p-1">
        {UNITS.map((u) => (
          <button
            key={u.id}
            role="tab"
            type="button"
            aria-selected={unit === u.id}
            onClick={() => {
              setUnit(u.id);
              setSelected(null);
            }}
            className={`h-10 rounded-lg text-sm font-medium ${unit === u.id ? "bg-bg text-fg shadow-sm" : "text-muted"}`}
          >
            {u.label}
          </button>
        ))}
      </div>

      <section aria-label="Progress" className="flex flex-col gap-2">
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Age" value={`${stats.ageYears}`} unit="years" />
          <Stat label="Lived" value={number.format(stats.lived)} unit={`${meta.label.toLowerCase()}`} />
          <Stat label="Ahead" value={number.format(stats.remaining)} unit={`of ${number.format(stats.total)}`} />
        </div>
        <div>
          <div className="mb-1 flex justify-between text-sm">
            <span className="text-muted">Life lived</span>
            <strong className="tabular-nums">{stats.percent}%</strong>
          </div>
          <div
            className="h-2.5 overflow-hidden rounded-full bg-surface-2"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={stats.percent}
            aria-label="Share of life lived"
          >
            <div className="h-full rounded-full bg-accent" style={{ width: `${stats.percent}%` }} />
          </div>
        </div>
      </section>

      <div className="rounded-2xl border border-line p-3 sm:p-4">
        <p className="mb-2 flex justify-between text-xs text-muted" aria-hidden>
          <span>Age ↓</span>
          <span>{unit === "weeks" ? "Week of the year →" : unit === "months" ? "Month of the year (2 years per row) →" : "Year in the decade →"}</span>
        </p>
        <LifeGrid
          unit={unit}
          lifeYears={settings.lifeYears}
          current={stats.current}
          tracked={showTracked ? tracked : null}
          selected={focus}
          onSelect={(i) => {
            setSelected(i);
            setBoxEditor(i);
          }}
          label={`Life in ${unit}: ${number.format(stats.lived)} of ${number.format(stats.total)} ${unit} lived, ${stats.percent} percent.`}
        />
      </div>

      <LifeLegend singular={meta.singular} showTracked={showTracked} />

      {detail && (
        <div aria-live="polite" className="rounded-2xl bg-surface p-4">
          <p className="font-semibold">
            {detail.state} · age {detail.age}
            {detail.position && `, ${detail.position}`}
          </p>
          <p className="text-sm text-muted">
            {formatDay(detail.from, "d MMM yyyy")} – {formatDay(detail.to, "d MMM yyyy")}
          </p>
          {detail.t ? (
            <p className="mt-1 flex items-center gap-2 text-sm">
              <span className="size-3 rounded-sm border border-line" style={{ background: levelFill(scoreToLevel(detail.t.avg)) }} />
              {detail.t.rated
                ? `Your rating: average ${detail.t.avg} (${levelLabel(detail.t.avg)})`
                : `Average day score ${detail.t.avg} (${levelLabel(detail.t.avg)}) from ${detail.t.days} tracked ${detail.t.days === 1 ? "day" : "days"}`}
            </p>
          ) : (
            focus <= stats.current && <p className="mt-1 text-sm text-muted">No tracked days in this {meta.singular}.</p>
          )}
          {detail.notes > 0 && (
            <Link
              href={`/diary/?from=${detail.from}&to=${detail.to}`}
              className="mt-2 inline-flex h-10 items-center font-medium text-accent underline-offset-4 hover:underline"
            >
              Read {detail.notes} diary {detail.notes === 1 ? "note" : "notes"} from this {meta.singular}
            </Link>
          )}
          {/* Keyboard-friendly way to move between boxes and open the editor */}
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelected(Math.max(0, focus - 1))}
              disabled={focus <= 0}
              className="grid size-11 place-items-center rounded-full border border-line disabled:opacity-30"
              aria-label={`Previous ${meta.singular}`}
            >
              <ChevronLeft />
            </button>
            <button
              type="button"
              onClick={() => setBoxEditor(focus)}
              className="h-11 flex-1 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-fg"
            >
              Open this {meta.singular}
            </button>
            <button
              type="button"
              onClick={() => setSelected(Math.min(stats.total - 1, focus + 1))}
              disabled={focus >= stats.total - 1}
              className="grid size-11 place-items-center rounded-full border border-line disabled:opacity-30"
              aria-label={`Next ${meta.singular}`}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      )}

      {boxEditor !== null && (
        <PeriodEditorSheet
          open
          onClose={() => setBoxEditor(null)}
          unit={unit}
          index={boxEditor}
          birth={birth}
          today={today}
        />
      )}

      <label className="flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-line px-4 py-2">
        <span className="text-sm">Colour {unit} by your ratings and tracked days</span>
        <input
          type="checkbox"
          checked={showTracked}
          onChange={(event) => setShowTracked(event.target.checked)}
          className="size-5 accent-[var(--accent)]"
        />
      </label>

      <button
        type="button"
        onClick={() => void exportPdf()}
        disabled={exporting}
        className="h-12 w-full rounded-xl bg-accent text-base font-semibold text-accent-fg disabled:opacity-60"
      >
        {exporting ? "Creating PDF…" : `Export Life in ${meta.label} (PDF)`}
      </button>

      <BottomSheet open={editing} onClose={() => setEditing(false)} title="Life calendar settings">
        {editing && (
          <div className="pb-2">
            <LifeSetup
              initial={{ birthDate: birth, lifeYears: settings.lifeYears, displayName: name }}
              today={today}
              submitLabel="Save"
              onSubmit={save}
            />
          </div>
        )}
      </BottomSheet>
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
