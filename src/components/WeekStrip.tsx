"use client";

import { formatDay, type DateKey } from "@/domain/dates";
import { scoreToLevel } from "@/domain/levels";
import { dayScore, isFulfilled } from "@/domain/scoring";
import type { DimensionId } from "@/domain/dimensions";
import type { EntryDoc } from "@/db/schema";
import { scoresOf } from "@/db/entries";
import { levelFill } from "@/lib/colors";

interface WeekStripProps {
  days: DateKey[];
  entries: EntryDoc[];
  selected: DateKey;
  threshold: number;
  counted: readonly DimensionId[];
  onSelect: (date: DateKey) => void;
}

/** The last 7 days as tappable squares, coloured by day score; a ring marks fulfilled days. */
export function WeekStrip({ days, entries, selected, threshold, counted, onSelect }: WeekStripProps) {
  const byDate = new Map(entries.map((e) => [e.date, e]));

  return (
    <ol className="grid grid-cols-7 gap-2" aria-label="Last 7 days">
      {days.map((date) => {
        const scores = scoresOf(byDate.get(date));
        const score = dayScore(scores);
        const level = scoreToLevel(score);
        const fulfilled = isFulfilled(scores, threshold, counted);
        const isSelected = date === selected;
        return (
          <li key={date}>
            <button
              type="button"
              onClick={() => onSelect(date)}
              aria-pressed={isSelected}
              aria-label={`${formatDay(date, "EEEE d MMMM")}: ${
                score === undefined ? "not scored" : `day score ${score}`
              }${fulfilled ? ", fulfilled" : ""}`}
              className={`flex w-full flex-col items-center gap-1 rounded-xl py-1.5 ${isSelected ? "bg-surface" : ""}`}
            >
              <span className={`text-xs ${isSelected ? "font-semibold text-fg" : "text-muted"}`}>
                {formatDay(date, "EEEEE")}
              </span>
              <span
                className={`block aspect-square w-full max-w-9 rounded-md border ${
                  level === -1 ? "border-dashed border-muted/60" : "border-line"
                } ${fulfilled ? "ring-2 ring-accent ring-offset-2 ring-offset-bg" : ""}`}
                style={{ background: levelFill(level) }}
              />
            </button>
          </li>
        );
      })}
    </ol>
  );
}
