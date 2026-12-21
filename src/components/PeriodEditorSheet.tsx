"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { scoresOf } from "@/db/entries";
import { useDb, useEntries, useLiveQuery, useSettings } from "@/db/hooks";
import {
  addPeriodLink,
  clearPeriodScore,
  deletePeriod,
  getPeriod,
  removePeriodLink,
  setPeriodNote,
  setPeriodScore,
  type PeriodKey,
} from "@/db/periods";
import type { PeriodDoc } from "@/db/schema";
import { periodAverages } from "@/domain/aggregates";
import { daysBetween, formatDay, type DateKey } from "@/domain/dates";
import { buildDiary } from "@/domain/diary";
import { DIMENSIONS, getDimension, type DimensionId } from "@/domain/dimensions";
import { boxRange, type LifeUnit } from "@/domain/life";
import { levelLabel, normalizeScore, scoreToLevel } from "@/domain/levels";
import { dayScore } from "@/domain/scoring";
import { levelFill } from "@/lib/colors";
import { BottomSheet } from "./BottomSheet";
import { LinksEditor } from "./LinksEditor";
import { NoteField, ScoreRow } from "./ScoreSheet";
import { LinkedText, SocialEmbed } from "./SocialEmbed";

const SINGULAR: Record<LifeUnit, string> = { weeks: "week", months: "month", years: "year" };
const MAX_DAYS_SHOWN = 7;

/** "Week 41 · age 34", "Month 10 · age 34" or "Age 34". */
export function boxTitle(unit: LifeUnit, index: number): string {
  if (unit === "years") return `Age ${index}`;
  if (unit === "months") return `Month ${(index % 12) + 1} · age ${Math.floor(index / 12)}`;
  return `Week ${(index % 52) + 1} · age ${Math.floor(index / 52)}`;
}

interface PeriodSheetProps {
  open: boolean;
  onClose: () => void;
  unit: LifeUnit;
  index: number;
  birth: DateKey;
  today: DateKey;
}

/**
 * Opens a box of the Life calendar. It starts in a read view (rating, the five
 * areas, notes, the diary of its days and embedded links); "Edit" switches to
 * editing, and "Done" returns to the view. The box recolours as you edit.
 */
export function PeriodEditorSheet({ open, onClose, unit, index, birth, today }: PeriodSheetProps) {
  const { from, to } = boxRange(unit, birth, index);
  return (
    <BottomSheet open={open} onClose={onClose} title={boxTitle(unit, index)}>
      {open && <PeriodPanel key={`${unit}-${from}`} periodKey={{ unit, from, to }} today={today} />}
    </BottomSheet>
  );
}

function PeriodPanel({ periodKey, today }: { periodKey: PeriodKey; today: DateKey }) {
  const { unit, from, to } = periodKey;
  const db = useDb();
  const { settings } = useSettings();
  const { data, loading } = useLiveQuery(`period:${unit}:${from}`, async (instance) => (await getPeriod(instance, unit, from)) ?? null);
  const future = from > today;
  const end = to < today ? to : today;
  const { data: entries } = useEntries(from, future ? from : end);
  const [mode, setMode] = useState<"view" | "edit">("view");
  const period = data ?? null;
  const singular = SINGULAR[unit];

  const inRange = future ? [] : (entries ?? []);
  const tracked = inRange.filter((e) => Object.keys(e.scores).length > 0);
  const averages = periodAverages(tracked.map((e) => ({ date: e.date, scores: scoresOf(e) })));

  return (
    <div className="flex flex-col gap-4 pb-2">
      <p className="text-sm text-muted">
        {formatDay(from, "d MMM yyyy")} – {formatDay(to, "d MMM yyyy")}
        {" · "}
        {future ? "ahead" : today <= to ? `this ${singular}` : "lived"}
      </p>

      {loading || !db ? (
        <p className="text-muted">Loading…</p>
      ) : mode === "view" || future ? (
        <PeriodView
          periodKey={periodKey}
          period={period}
          averages={averages}
          trackedDays={tracked.length}
          entries={inRange}
          today={today}
          threshold={settings.threshold}
          autoEmbeds={settings.autoEmbeds}
          onEdit={future ? undefined : () => setMode("edit")}
        />
      ) : (
        <PeriodEdit
          periodKey={periodKey}
          period={period}
          averages={averages}
          trackedDays={tracked.length}
          threshold={settings.threshold}
          onDone={() => setMode("view")}
        />
      )}
    </div>
  );
}

function Swatch({ score, dashed }: { score: number | undefined; dashed?: boolean }) {
  return (
    <span
      className={`size-4 shrink-0 rounded border ${score === undefined || dashed ? "border-dashed border-muted" : "border-line"}`}
      style={{ background: levelFill(scoreToLevel(score)) }}
      aria-hidden
    />
  );
}

function PeriodView({
  periodKey,
  period,
  averages,
  trackedDays,
  entries,
  today,
  threshold,
  autoEmbeds,
  onEdit,
}: {
  periodKey: PeriodKey;
  period: PeriodDoc | null;
  averages: Partial<Record<DimensionId, number>>;
  trackedDays: number;
  entries: Parameters<typeof buildDiary>[0];
  today: DateKey;
  threshold: number;
  autoEmbeds: boolean;
  onEdit?: () => void;
}) {
  const { unit, from, to } = periodKey;
  const singular = SINGULAR[unit];
  const rated = period ? Object.values(period.scores).map((s) => s?.value).filter((v): v is number => v !== undefined) : [];
  const ratedAvg = rated.length ? Math.round((rated.reduce((a, b) => a + b, 0) / rated.length) * 10) / 10 : undefined;
  const trackedAvg = dayScore(averages);
  const shade = ratedAvg ?? trackedAvg;
  const days = buildDiary(entries);
  const hasAnything = Boolean(period) || trackedDays > 0 || days.length > 0;

  if (from > today) {
    const weeks = Math.max(1, Math.round(daysBetween(today, from) / 7));
    return (
      <p className="rounded-xl bg-surface p-4 text-muted">
        This {singular} has not happened yet. It starts in about {weeks} {weeks === 1 ? "week" : "weeks"}; you can rate it
        once it begins.
      </p>
    );
  }

  return (
    <>
      <div className="flex items-center gap-3 rounded-xl bg-surface p-3">
        <Swatch score={shade} />
        <p className="text-sm">
          {ratedAvg !== undefined
            ? `Your rating: average ${ratedAvg} (${levelLabel(ratedAvg)})`
            : trackedAvg !== undefined
              ? `From ${trackedDays} tracked ${trackedDays === 1 ? "day" : "days"}: average ${trackedAvg} (${levelLabel(trackedAvg)})`
              : `Not rated yet. Tap Rate to rate this ${singular}.`}
        </p>
      </div>

      <section aria-label="Five areas">
        <ul className="flex flex-col divide-y divide-line">
          {DIMENSIONS.map((dim) => {
            const own = period?.scores[dim.id]?.value;
            const fromDays = averages[dim.id];
            const value = own ?? fromDays;
            const note = period?.notes[dim.id];
            return (
              <li key={dim.id} className="py-2.5">
                <div className="flex items-center gap-3">
                  <Swatch score={value} dashed={own === undefined && fromDays !== undefined} />
                  <span className="flex-1">{dim.label}</span>
                  <span className={`font-semibold tabular-nums ${value !== undefined && value < threshold ? "text-warning" : ""}`}>
                    {value === undefined ? "–" : value}
                  </span>
                  <span className="w-28 text-right text-xs text-muted">
                    {value === undefined ? "Not rated" : own !== undefined ? levelLabel(value) : `${levelLabel(value)} · days avg`}
                  </span>
                </div>
                {note && (
                  <p className="mt-1 pl-7 text-sm break-words whitespace-pre-wrap text-muted">
                    <LinkedText text={note} render={(t) => t} />
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {period?.note && (
        <section aria-label={`Note on this ${singular}`} className="rounded-xl bg-surface p-3">
          <p className="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">Note on this {singular}</p>
          <p className="text-[15px] leading-relaxed break-words whitespace-pre-wrap">
            <LinkedText text={period.note} render={(t) => t} />
          </p>
        </section>
      )}

      {period?.links && period.links.length > 0 && (
        <section aria-label="Links" className="flex flex-col gap-2">
          <p className="text-xs font-semibold tracking-wide text-muted uppercase">Links</p>
          {period.links.map((link) => (
            <SocialEmbed key={link} link={link} autoLoad={autoEmbeds} />
          ))}
        </section>
      )}

      {days.length > 0 && (
        <section aria-label={`Diary of this ${singular}`} className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xs font-semibold tracking-wide text-muted uppercase">
              Diary · {days.length} {days.length === 1 ? "day" : "days"} with notes
            </p>
            <Link href={`/diary/?from=${from}&to=${to}`} className="text-sm font-medium text-accent underline-offset-4 hover:underline">
              Open in Life Diary
            </Link>
          </div>
          {days.slice(0, MAX_DAYS_SHOWN).map((day) => (
            <article key={day.key} className="rounded-xl border border-line p-3">
              <h4 className="text-sm font-semibold">{formatDay(day.date, "EEEE d MMMM yyyy")}</h4>
              <ul className="mt-1 flex flex-col gap-1.5">
                {day.notes.map((n) => (
                  <li key={n.area} className="text-sm break-words whitespace-pre-wrap">
                    {n.area !== "day" && <span className="font-semibold text-muted">{getDimension(n.area).label}: </span>}
                    <LinkedText text={n.text} render={(t) => t} />
                  </li>
                ))}
              </ul>
              {day.links.length > 0 && (
                <div className="mt-2 flex flex-col gap-2">
                  {day.links.map((link) => (
                    <SocialEmbed key={link} link={link} autoLoad={autoEmbeds} />
                  ))}
                </div>
              )}
            </article>
          ))}
          {days.length > MAX_DAYS_SHOWN && (
            <Link href={`/diary/?from=${from}&to=${to}`} className="text-sm font-medium text-accent underline-offset-4 hover:underline">
              See all {days.length} days in the Life Diary
            </Link>
          )}
        </section>
      )}

      {!hasAnything && (
        <p className="text-sm text-muted">Nothing here yet: no rating, tracked days, notes or links for this {singular}.</p>
      )}

      {onEdit && (
        <button type="button" onClick={onEdit} className="h-12 w-full rounded-xl bg-accent font-semibold text-accent-fg">
          {period ? `Edit this ${singular}` : `Rate this ${singular}`}
        </button>
      )}
    </>
  );
}

function PeriodEdit({
  periodKey,
  period,
  averages,
  trackedDays,
  threshold,
  onDone,
}: {
  periodKey: PeriodKey;
  period: PeriodDoc | null;
  averages: Partial<Record<DimensionId, number>>;
  trackedDays: number;
  threshold: number;
  onDone: () => void;
}) {
  const db = useDb();
  const { unit, from } = periodKey;
  const singular = SINGULAR[unit];
  const [confirmClear, setConfirmClear] = useState(false);

  const onScore = useCallback((id: DimensionId, value: number) => db && void setPeriodScore(db, periodKey, id, value), [db, periodKey]);
  const onClear = useCallback((id: DimensionId) => db && void clearPeriodScore(db, periodKey, id), [db, periodKey]);
  const onNote = useCallback((id: DimensionId, text: string) => db && void setPeriodNote(db, periodKey, id, text), [db, periodKey]);

  if (!db) return null;

  const fillFromTracked = async () => {
    for (const dim of DIMENSIONS) {
      const avg = averages[dim.id];
      if (avg !== undefined) await setPeriodScore(db, periodKey, dim.id, normalizeScore(avg));
    }
  };

  return (
    <>
      <p className="text-sm text-muted">
        Rate this {singular} as a whole. Your rating sets the colour of its box; without one, the box uses the days you
        tracked. Changes save as you go.
      </p>

      {trackedDays > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface p-3">
          <p className="text-sm">
            {trackedDays} tracked {trackedDays === 1 ? "day" : "days"} in this {singular}.
          </p>
          <button
            type="button"
            onClick={() => void fillFromTracked()}
            className="h-10 rounded-lg border border-line px-3 text-sm font-medium hover:bg-bg"
          >
            Fill in from tracked days
          </button>
        </div>
      )}

      <ul className="flex flex-col gap-6">
        {DIMENSIONS.map((dim) => (
          <li key={dim.id}>
            <ScoreRow
              id={dim.id}
              value={period?.scores[dim.id]?.value}
              note={period?.notes[dim.id] ?? ""}
              threshold={threshold}
              onScore={onScore}
              onClear={onClear}
              onNote={onNote}
            />
          </li>
        ))}
      </ul>

      <NoteField
        label={`Note on this ${singular}`}
        initial={period?.note ?? ""}
        onSave={(text) => void setPeriodNote(db, periodKey, "period", text)}
        startOpen={Boolean(period?.note)}
      />

      <LinksEditor
        links={period?.links ?? []}
        onAdd={(link) => addPeriodLink(db, periodKey, link)}
        onRemove={(link) => void removePeriodLink(db, periodKey, link)}
      />

      {period && (
        <button
          type="button"
          onClick={() => {
            if (!confirmClear) {
              setConfirmClear(true);
              return;
            }
            void deletePeriod(db, unit, from).then(onDone);
          }}
          className="h-11 self-start rounded-lg px-1 text-sm font-medium text-warning underline-offset-4 hover:underline"
        >
          {confirmClear ? `Tap again to clear this ${singular}'s rating, notes and links` : `Clear this ${singular}'s rating`}
        </button>
      )}

      <button type="button" onClick={onDone} className="h-12 w-full rounded-xl bg-accent font-semibold text-accent-fg">
        Done
      </button>
    </>
  );
}
