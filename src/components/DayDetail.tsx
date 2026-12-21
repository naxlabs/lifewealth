"use client";

import Link from "next/link";
import { DIMENSIONS } from "@/domain/dimensions";
import { formatDay, type DateKey } from "@/domain/dates";
import { levelLabel, scoreToLevel } from "@/domain/levels";
import { dayScore, dayStatus } from "@/domain/scoring";
import type { DimensionId } from "@/domain/dimensions";
import { scoresOf } from "@/db/entries";
import type { EntryDoc } from "@/db/schema";
import { levelFill } from "@/lib/colors";
import { BottomSheet } from "./BottomSheet";

interface DayDetailProps {
  date: DateKey | null;
  entry: EntryDoc | undefined;
  threshold: number;
  counted: readonly DimensionId[];
  onClose: () => void;
}

export function DayDetail({ date, entry, threshold, counted, onClose }: DayDetailProps) {
  const scores = scoresOf(entry);
  const status = dayStatus(scores, threshold, counted);
  const score = dayScore(scores);

  return (
    <BottomSheet
      open={date !== null}
      onClose={onClose}
      title={date ? formatDay(date, "EEEE d MMMM yyyy") : ""}
      footer={
        date && (
          <Link
            href={`/?d=${date}`}
            className="flex h-12 w-full items-center justify-center rounded-xl bg-accent font-semibold text-accent-fg"
          >
            Open on Today
          </Link>
        )
      }
    >
      <p className={`mb-3 font-medium ${status.fulfilled ? "text-accent" : "text-muted"}`}>
        {status.fulfilled ? "Fulfilled" : "Not fulfilled"}
        {score !== undefined && <span className="text-muted"> · day score {score}</span>}
      </p>
      <ul className="flex flex-col divide-y divide-line">
        {DIMENSIONS.map((dim) => {
          const value = scores[dim.id];
          const note = entry?.notes[dim.id];
          return (
            <li key={dim.id} className="py-2.5">
              <div className="flex items-center gap-3">
                <span
                  className={`size-4 rounded border ${value === undefined ? "border-dashed border-muted" : "border-line"}`}
                  style={{ background: levelFill(scoreToLevel(value)) }}
                  aria-hidden
                />
                <span className="flex-1">{dim.label}</span>
                <span className={`font-semibold tabular-nums ${value !== undefined && value < threshold ? "text-warning" : ""}`}>
                  {value ?? "–"}
                </span>
                <span className="w-20 text-right text-sm text-muted">{levelLabel(value)}</span>
              </div>
              {note && <p className="mt-1 pl-7 text-sm text-muted">{note}</p>}
            </li>
          );
        })}
      </ul>
      {entry?.dayNote && <p className="mt-3 rounded-xl bg-surface p-3 text-sm">{entry.dayNote}</p>}
    </BottomSheet>
  );
}
