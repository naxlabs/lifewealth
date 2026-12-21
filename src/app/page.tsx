"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useRef, useState, type TouchEvent } from "react";
import { BottomSheet } from "@/components/BottomSheet";
import { ExportPdfSheet } from "@/components/ExportPdfSheet";
import { InstallBanner } from "@/components/InstallPrompt";
import { LifeCalendarCard } from "@/components/LifeCalendarCard";
import { ChevronLeft, ChevronRight, CheckIcon, DiaryIcon } from "@/components/Icons";
import { Onboarding } from "@/components/Onboarding";
import { ScoreSheet } from "@/components/ScoreSheet";
import { ShareSheet } from "@/components/ShareSheet";
import { WealthChart } from "@/components/WealthChart";
import { WeekStrip } from "@/components/WeekStrip";
import { addLink, clearScore, removeLink, scoresOf, setNote, setScore } from "@/db/entries";
import { useDb, useEntries, useEntry, useLiveQuery, useSettings } from "@/db/hooks";
import { updateSettings } from "@/db/settings";
import { daysBetween, formatDay, isDateKey, rangeKeys, shiftKey, type DateKey } from "@/domain/dates";
import type { DimensionId } from "@/domain/dimensions";
import { dayStatus } from "@/domain/scoring";
import { statusMessage } from "@/domain/status";
import { requestPersistentStorage } from "@/lib/device";
import { useToday } from "@/lib/useToday";

/** Days that can still be scored: today and the 6 before it. */
const BACKFILL_DAYS = 7;

export default function HomePage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <Home />
    </Suspense>
  );
}

function Home() {
  const today = useToday();
  const params = useSearchParams();
  const requested = params.get("d");
  const [picked, setPicked] = useState<DateKey | null>(null);
  const date: DateKey = picked ?? (requested && isDateKey(requested) && requested <= today ? requested : today);

  const db = useDb();
  const { settings, loading: settingsLoading } = useSettings();
  const { data: entry } = useEntry(date);
  const weekFrom = shiftKey(today, -(BACKFILL_DAYS - 1));
  const { data: weekEntries } = useEntries(weekFrom, today);
  const { data: loggedDays } = useLiveQuery("logged-days", async (instance) => {
    const res = await instance.allDocs({ startkey: "entry:", endkey: "entry:\uffff" });
    return res.rows.length;
  });

  const [sheet, setSheet] = useState<DimensionId | "all" | null>(null);
  const [readOnlyNotice, setReadOnlyNotice] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [sharing, setSharing] = useState(false);

  const age = daysBetween(date, today);
  const editable = age >= 0 && age < BACKFILL_DAYS;
  const isToday = date === today;
  const scores = scoresOf(entry ?? undefined);
  const status = dayStatus(scores, settings.threshold, settings.counted);
  const name = settings.displayName || "You";

  const go = (offset: number) => {
    const next = shiftKey(date, offset);
    if (next > today) return;
    setPicked(next);
  };

  // Swipe left/right on the chart moves between days; the arrows do the same.
  const touchX = useRef<number | null>(null);
  const onTouchStart = (event: TouchEvent) => {
    touchX.current = event.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (event: TouchEvent) => {
    if (touchX.current === null) return;
    const dx = (event.changedTouches[0]?.clientX ?? 0) - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) > 60) go(dx > 0 ? -1 : 1);
  };

  const open = (focus: DimensionId | "all") => {
    if (editable) setSheet(focus);
    else setReadOnlyNotice(true);
  };

  const onScore = useCallback((id: DimensionId, value: number) => db && void setScore(db, date, id, value), [db, date]);
  const onClear = useCallback((id: DimensionId) => db && void clearScore(db, date, id), [db, date]);
  const onNote = useCallback((id: DimensionId | "day", text: string) => db && void setNote(db, date, id, text), [db, date]);
  const onAddLink = useCallback(async (link: string) => (db ? addLink(db, date, link) : false), [db, date]);
  const onRemoveLink = useCallback((link: string) => db && void removeLink(db, date, link), [db, date]);

  return (
    <div className="flex flex-col gap-4 lg:grid lg:max-w-5xl lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)] lg:items-start lg:gap-x-10">
      <header className="flex items-start justify-between gap-2 pt-2 lg:col-span-2">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold tracking-tight">
            Wealth ({name} · {isToday ? "Today" : formatDay(date, "EEE")})
          </h1>
          <p className="text-sm text-muted">{formatDay(date, "EEEE d MMMM yyyy")}</p>
        </div>
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={() => go(-1)}
            className="grid size-11 place-items-center rounded-full hover:bg-surface"
            aria-label="Previous day"
          >
            <ChevronLeft />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            disabled={isToday}
            className="grid size-11 place-items-center rounded-full hover:bg-surface disabled:opacity-30"
            aria-label="Next day"
          >
            <ChevronRight />
          </button>
        </div>
      </header>

      <section aria-label="Wealth chart" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} className="touch-pan-y">
        {entry === undefined ? (
          <div className="aspect-[360/292] w-full animate-pulse rounded-2xl bg-surface" />
        ) : (
          <WealthChart
            values={scores}
            threshold={settings.threshold}
            label={`Wealth on ${formatDay(date, "EEEE d MMMM")}`}
            onSelect={open}
            onAdjust={editable ? onScore : undefined}
          />
        )}
        {editable && <p className="mt-1 text-center text-xs text-muted">Drag a bar up or down to adjust · tap it for notes</p>}
      </section>

      <div className="flex flex-col gap-4 lg:sticky lg:top-8 lg:pt-6">
      <p
        className={`flex items-center gap-2 text-base ${status.fulfilled ? "font-semibold text-accent" : ""}`}
        aria-live="polite"
      >
        {status.fulfilled && <CheckIcon className="size-5" />}
        {statusMessage(status, settings.threshold)}
      </p>

      {editable ? (
        <button
          type="button"
          onClick={() => open("all")}
          className="h-12 w-full rounded-xl bg-accent text-base font-semibold text-accent-fg shadow-sm active:opacity-90"
        >
          {isToday ? "Score your day" : `Score ${formatDay(date, "EEEE")}`}
        </button>
      ) : (
        <p className="rounded-xl bg-surface p-3 text-sm text-muted">
          Read-only: days older than {BACKFILL_DAYS} days can be viewed but not changed.
        </p>
      )}

      <WeekStrip
        days={rangeKeys(weekFrom, today)}
        entries={weekEntries ?? []}
        selected={date}
        threshold={settings.threshold}
        counted={settings.counted}
        onSelect={setPicked}
      />
      <InstallBanner engaged={(loggedDays ?? 0) >= 3 || status.fulfilled} />
      <div className="flex items-center justify-center gap-2">
        <Link
          href="/diary/"
          className="flex h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-accent underline-offset-4 hover:underline"
        >
          <DiaryIcon className="size-4" />
          Life Diary
        </Link>
        <span className="text-line" aria-hidden>
          |
        </span>
        <button
          type="button"
          onClick={() => setSharing(true)}
          className="h-11 rounded-lg px-3 text-sm font-medium text-accent underline-offset-4 hover:underline"
        >
          Share
        </button>
        <span className="text-line" aria-hidden>
          |
        </span>
        <button
          type="button"
          onClick={() => setExporting(true)}
          className="h-11 rounded-lg px-3 text-sm font-medium text-accent underline-offset-4 hover:underline"
        >
          Export PDF
        </button>
      </div>
      </div>

      <div className="lg:col-span-2 lg:max-w-xl">
        <LifeCalendarCard />
      </div>

      <ShareSheet
        open={sharing}
        onClose={() => setSharing(false)}
        date={date}
        isToday={isToday}
        entry={entry}
        settings={settings}
      />

      <ExportPdfSheet open={exporting} onClose={() => setExporting(false)} initialKind="day" initialDate={date} />

      <ScoreSheet
        open={sheet !== null}
        onClose={() => setSheet(null)}
        date={date}
        isToday={isToday}
        entry={entry}
        focus={sheet ?? "all"}
        threshold={settings.threshold}
        onScore={onScore}
        onClear={onClear}
        onNote={onNote}
        onAddLink={onAddLink}
        onRemoveLink={onRemoveLink}
      />

      <BottomSheet open={readOnlyNotice} onClose={() => setReadOnlyNotice(false)} title="This day is read-only">
        <p className="pb-2 text-muted">
          You can score today and the {BACKFILL_DAYS - 1} days before it. Older days stay as they were so your history
          stays honest.
        </p>
      </BottomSheet>

      {db && !settingsLoading && (
        <Onboarding
          open={!settings.onboarded}
          onFinish={({ displayName, threshold }) => {
            void updateSettings(db, { displayName, threshold, onboarded: true });
            void requestPersistentStorage();
          }}
        />
      )}
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div className="flex flex-col gap-4 pt-2" aria-busy="true">
      <div className="h-8 w-2/3 rounded-lg bg-surface" />
      <div className="aspect-[360/292] w-full rounded-2xl bg-surface" />
      <div className="h-12 w-full rounded-xl bg-surface" />
    </div>
  );
}
