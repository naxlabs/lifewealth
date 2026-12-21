"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useId, useMemo, useState } from "react";
import { scoresOf } from "@/db/entries";
import { useEntries, usePeriods, useSettings } from "@/db/hooks";
import type { EntryDoc } from "@/db/schema";
import { formatDay, isDateKey } from "@/domain/dates";
import { buildDiary, filterDiary, highlightParts, linkCount, noteCount, type DiaryArea, type DiaryDay } from "@/domain/diary";
import { periodRange, shiftKey, type PeriodKind } from "@/domain/dates";
import { ChevronLeft, ChevronRight } from "@/components/Icons";
import { LinkedText, SocialEmbed } from "@/components/SocialEmbed";
import { DIMENSIONS, getDimension } from "@/domain/dimensions";
import { levelLabel, scoreToLevel } from "@/domain/levels";
import { dayScore, isFulfilled } from "@/domain/scoring";
import { levelFill } from "@/lib/colors";
import { useToday } from "@/lib/useToday";

const PAGE = 40;

type Period = "all" | "day" | PeriodKind;
const PERIODS: { id: Period; label: string }[] = [
  { id: "all", label: "All" },
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
  { id: "year", label: "Year" },
];

const AREAS: { id: DiaryArea; label: string }[] = [
  { id: "all", label: "All" },
  { id: "day", label: "Day notes" },
  ...DIMENSIONS.map((d) => ({ id: d.id as DiaryArea, label: d.id === "spiritual" ? "Spiritual" : d.label })),
];

/** Every note from every day, as a searchable diary. Everything is read from the local database. */
export function DiaryScreen() {
  const today = useToday();
  const router = useRouter();
  const params = useSearchParams();
  const { settings } = useSettings();
  const { data: entries } = useEntries("0000-01-01", today);
  const [query, setQuery] = useState("");
  const [area, setArea] = useState<DiaryArea>("all");
  const [limit, setLimit] = useState(PAGE);
  const [period, setPeriod] = useState<Period>("all");
  const [offset, setOffset] = useState(0);
  const searchId = useId();
  const deferredQuery = useDeferredValue(query);

  const fromParam = params.get("from");
  const toParam = params.get("to");
  const linkFrom = fromParam && isDateKey(fromParam) ? fromParam : undefined;
  const linkTo = toParam && isDateKey(toParam) ? toParam : undefined;
  const fromLink = Boolean(linkFrom || linkTo); // opened from the Life calendar with a date range

  // Day / week / month / year browsing, like Insights.
  const range =
    period === "all"
      ? null
      : period === "day"
        ? { from: shiftKey(today, offset), to: shiftKey(today, offset), label: formatDay(shiftKey(today, offset), "EEEE d MMMM yyyy") }
        : periodRange(period, today, offset, settings.weekStart);
  const from = fromLink ? linkFrom : range?.from;
  const to = fromLink ? linkTo : range?.to;

  const byDate = useMemo(() => new Map((entries ?? []).map((e) => [e.date, e])), [entries]);
  const { data: periods } = usePeriods();
  const diary = useMemo(() => buildDiary(entries ?? [], periods ?? []), [entries, periods]);
  const shown = useMemo(
    () => filterDiary(diary, { query: deferredQuery, area, from, to }),
    [diary, deferredQuery, area, from, to],
  );
  const filtering = Boolean(deferredQuery.trim()) || area !== "all" || Boolean(from || to);
  const links = linkCount(diary);
  const months = groupByMonth(shown.slice(0, limit));

  return (
    <div className="flex flex-col gap-4 lg:max-w-2xl">
      <header className="pt-2">
        <h1 className="text-2xl font-bold tracking-tight">Life Diary</h1>
        <p className="text-muted">
          {entries === undefined
            ? "Loading…"
            : `${noteCount(diary)} ${noteCount(diary) === 1 ? "note" : "notes"}${links ? ` and ${links} ${links === 1 ? "link" : "links"}` : ""} across ${diary.length} ${diary.length === 1 ? "day" : "days"}`}
        </p>
      </header>

      {diary.length > 0 && (
        <>
          <div>
            <label htmlFor={searchId} className="sr-only">
              Search your diary
            </label>
            <input
              id={searchId}
              type="search"
              value={query}
              enterKeyHint="search"
              autoComplete="off"
              placeholder="Search your notes"
              onChange={(event) => {
                setQuery(event.target.value);
                setLimit(PAGE);
              }}
              className="h-12 w-full rounded-xl border border-line bg-surface px-4 text-base"
            />
          </div>

          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Area">
            {AREAS.map((a) => (
              <button
                key={a.id}
                type="button"
                aria-pressed={area === a.id}
                onClick={() => {
                  setArea(a.id);
                  setLimit(PAGE);
                }}
                className={`h-10 shrink-0 rounded-full border px-4 text-sm font-medium ${
                  area === a.id ? "border-accent bg-accent-soft text-fg" : "border-line text-muted hover:text-fg"
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>

          {!fromLink && (
            <div className="flex flex-col gap-2">
              <div role="tablist" aria-label="Period" className="grid grid-cols-5 gap-1 rounded-xl bg-surface p-1">
                {PERIODS.map((p) => (
                  <button
                    key={p.id}
                    role="tab"
                    type="button"
                    aria-selected={period === p.id}
                    onClick={() => {
                      setPeriod(p.id);
                      setOffset(0);
                      setLimit(PAGE);
                    }}
                    className={`h-10 rounded-lg text-sm font-medium ${period === p.id ? "bg-bg text-fg shadow-sm" : "text-muted"}`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              {range && (
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setOffset(offset - 1)}
                    className="grid size-11 place-items-center rounded-full hover:bg-surface"
                    aria-label={`Previous ${period}`}
                  >
                    <ChevronLeft />
                  </button>
                  <p className="font-semibold" aria-live="polite">
                    {range.label}
                  </p>
                  <button
                    type="button"
                    onClick={() => setOffset(offset + 1)}
                    disabled={offset >= 0}
                    className="grid size-11 place-items-center rounded-full hover:bg-surface disabled:opacity-30"
                    aria-label={`Next ${period}`}
                  >
                    <ChevronRight />
                  </button>
                </div>
              )}
            </div>
          )}

          {fromLink && (
            <p className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface px-4 py-2 text-sm">
              <span>
                Showing {from ? formatDay(from, "d MMM yyyy") : "the start"} – {to ? formatDay(to, "d MMM yyyy") : "today"}
              </span>
              <button
                type="button"
                onClick={() => router.replace("/diary/")}
                className="h-10 font-medium text-accent underline-offset-4 hover:underline"
              >
                Show all days
              </button>
            </p>
          )}

          <p className="sr-only" aria-live="polite">
            {filtering ? `${shown.length} days match` : ""}
          </p>
        </>
      )}

      {entries !== undefined && diary.length === 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-line p-5">
          <h2 className="font-semibold">Your diary starts with a note</h2>
          <p className="text-muted">
            When you score your day, tap <strong className="text-fg">+ Add note</strong> under any area, write a note for
            the whole day, or attach links to your social media posts. Everything lands here, day by day, so you can look
            back on your life later. Notes stay on this device.
          </p>
          <Link
            href="/"
            className="flex h-12 items-center justify-center rounded-xl bg-accent font-semibold text-accent-fg"
          >
            Write today&apos;s notes
          </Link>
        </div>
      )}

      {diary.length > 0 && shown.length === 0 && (
        <p className="rounded-2xl bg-surface p-4 text-muted">
          {range && !deferredQuery.trim() && area === "all"
            ? `No notes or links for ${range.label}.`
            : "No notes match. Try another word, area or period."}
        </p>
      )}

      {months.map(({ month, days }) => (
        <section key={month} aria-labelledby={`month-${month}`} className="flex flex-col gap-3">
          <h2
            id={`month-${month}`}
            className="sticky top-0 z-10 -mx-4 bg-bg/95 px-4 py-2 text-sm font-semibold tracking-wide text-muted uppercase backdrop-blur sm:mx-0 sm:px-0"
          >
            {formatDay(`${month}-01`, "MMMM yyyy")}
          </h2>
          {days.map((day) => (
            <DiaryCard
              key={day.key}
              day={day}
              entry={byDate.get(day.date)}
              query={deferredQuery}
              threshold={settings.threshold}
              counted={settings.counted}
              autoEmbeds={settings.autoEmbeds}
            />
          ))}
        </section>
      ))}

      {shown.length > limit && (
        <button
          type="button"
          onClick={() => setLimit(limit + PAGE)}
          className="h-12 w-full rounded-xl border border-line bg-surface text-sm font-semibold hover:bg-surface-2"
        >
          Show older days ({shown.length - limit} more)
        </button>
      )}
    </div>
  );
}

function DiaryCard({
  day,
  entry,
  query,
  threshold,
  counted,
  autoEmbeds,
}: {
  day: DiaryDay;
  autoEmbeds: boolean;
  entry: EntryDoc | undefined;
  query: string;
  threshold: number;
  counted: Parameters<typeof isFulfilled>[2];
}) {
  const scores = scoresOf(entry);
  const score = dayScore(scores);
  const fulfilled = isFulfilled(scores, threshold, counted);
  const headingId = `diary-${day.key.replace(/:/g, "-")}`;
  const period = day.period;
  const periodTitle = period
    ? period.unit === "weeks"
      ? `Week of ${formatDay(period.from, "d MMMM yyyy")}`
      : period.unit === "months"
        ? `Month from ${formatDay(period.from, "d MMMM yyyy")}`
        : `Year from ${formatDay(period.from, "d MMMM yyyy")}`
    : "";

  return (
    <article
      aria-labelledby={headingId}
      className={`rounded-2xl border p-4 ${period ? "border-accent/40 bg-accent-soft/40" : "border-line"}`}
    >
      <header className="mb-2 flex items-start justify-between gap-3">
        {period ? (
          <div>
            <p className="text-xs font-semibold tracking-wide text-accent uppercase">
              {period.unit === "weeks" ? "Week" : period.unit === "months" ? "Month" : "Year"} reflection
            </p>
            <h3 id={headingId} className="font-semibold">
              {periodTitle}
            </h3>
            <p className="text-sm text-muted">
              {formatDay(period.from, "d MMM yyyy")} – {formatDay(period.to, "d MMM yyyy")}
              {period.avg !== undefined && ` · your rating ${period.avg}`}
            </p>
          </div>
        ) : (
          <div>
            <h3 id={headingId} className="font-semibold">
              {formatDay(day.date, "EEEE d MMMM")}
            </h3>
            <p className={`text-sm ${fulfilled ? "font-medium text-accent" : "text-muted"}`}>
              {fulfilled ? "Fulfilled" : score === undefined ? "Not scored" : "Not fulfilled"}
              {score !== undefined && <span className="text-muted"> · day score {score}</span>}
            </p>
          </div>
        )}
        <Link
          href={period ? "/life/" : `/?d=${day.date}`}
          className="flex h-10 shrink-0 items-center rounded-lg px-3 text-sm font-medium text-accent hover:bg-surface"
          aria-label={period ? `Open the Life calendar` : `Open ${formatDay(day.date, "EEEE d MMMM")} on Today`}
        >
          {period ? "Open in Life" : "Open day"}
        </Link>
      </header>
      <ul className="flex flex-col gap-3">
        {day.notes.map((note) => (
          <li key={note.area}>
            {note.area === "day" ? (
              <p className="text-[15px] leading-relaxed break-words whitespace-pre-wrap">
                <LinkedText text={note.text} render={(part) => <Highlighted text={part} query={query} />} />
              </p>
            ) : (
              <div className="flex gap-2.5">
                <span
                  className={`mt-1.5 size-3 shrink-0 rounded-sm border ${note.score === undefined ? "border-dashed border-muted" : "border-line"}`}
                  style={{ background: levelFill(scoreToLevel(note.score)) }}
                  aria-hidden
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold tracking-wide text-muted uppercase">
                    {getDimension(note.area).label}
                    {note.score !== undefined && (
                      <span className="font-normal normal-case">
                        {" "}
                        · {note.score} {levelLabel(note.score)}
                      </span>
                    )}
                  </p>
                  <p className="text-[15px] leading-relaxed break-words whitespace-pre-wrap">
                    <LinkedText text={note.text} render={(part) => <Highlighted text={part} query={query} />} />
                  </p>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      {day.links.length > 0 && (
        <div className={`flex flex-col gap-2 ${day.notes.length > 0 ? "mt-4" : ""}`}>
          <p className="text-xs font-semibold tracking-wide text-muted uppercase">
            {day.links.length === 1 ? "Link" : `${day.links.length} links`}
          </p>
          {day.links.map((link) => (
            <SocialEmbed key={link} link={link} autoLoad={autoEmbeds} />
          ))}
        </div>
      )}
    </article>
  );
}

function Highlighted({ text, query }: { text: string; query: string }) {
  return (
    <>
      {highlightParts(text, query).map((part, i) =>
        part.match ? (
          <mark key={i} className="rounded bg-accent-soft px-0.5 text-fg">
            {part.text}
          </mark>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}

function groupByMonth(days: DiaryDay[]): { month: string; days: DiaryDay[] }[] {
  const groups: { month: string; days: DiaryDay[] }[] = [];
  for (const day of days) {
    const month = day.date.slice(0, 7);
    const last = groups.at(-1);
    if (last?.month === month) last.days.push(day);
    else groups.push({ month, days: [day] });
  }
  return groups;
}
