"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import { formatDay, type DateKey } from "@/domain/dates";
import type { HeatmapGrid as Grid } from "@/domain/heatmap";
import type { LevelOrEmpty } from "@/domain/levels";
import { levelFill } from "@/lib/colors";

const CELL = 13;
const GAP = 3;
const STEP = CELL + GAP;

interface HeatmapGridProps {
  grid: Grid;
  weekStart: 0 | 1;
  levelOf: (date: DateKey) => LevelOrEmpty;
  describe: (date: DateKey) => string;
  hue?: number;
  focusDate: DateKey;
  onSelect: (date: DateKey) => void;
}

/**
 * Contribution grid. On phones it scrolls sideways and opens at the current
 * week; weekday labels stay pinned. Arrow keys move between days.
 */
export function HeatmapGrid({ grid, weekStart, levelOf, describe, hue, focusDate, onSelect }: HeatmapGridProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const cells = useRef(new Map<DateKey, HTMLButtonElement>());

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [grid]);

  const flat = grid.weeks.flat();
  const onKeyDown = (event: KeyboardEvent, date: DateKey) => {
    const moves: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 };
    const move = moves[event.key];
    if (move === undefined) return;
    event.preventDefault();
    let index = flat.indexOf(date) + move;
    while (index >= 0 && index < flat.length && !flat[index]) index += Math.sign(move);
    const target = flat[index];
    if (target) cells.current.get(target)?.focus();
  };

  const dayLabels = weekStart === 1 ? ["Mon", "", "Wed", "", "Fri", "", ""] : ["", "Mon", "", "Wed", "", "Fri", ""];

  return (
    <div className="relative flex rounded-2xl border border-line bg-bg p-3">
      <div className="sticky left-0 z-10 shrink-0 bg-bg pr-2" aria-hidden>
        <div style={{ height: 20 }} />
        {dayLabels.map((label, i) => (
          <div key={i} className="text-[11px] leading-none text-muted" style={{ height: STEP, paddingTop: 2 }}>
            {label}
          </div>
        ))}
      </div>
      <div ref={scroller} className="min-w-0 flex-1 overflow-x-auto overscroll-x-contain pb-1">
        <div className="relative" style={{ width: grid.weeks.length * STEP, height: 20 }} aria-hidden>
          {grid.months.map((m) => (
            <span key={m.col} className="absolute top-0 text-[11px] text-muted" style={{ left: m.col * STEP }}>
              {m.label}
            </span>
          ))}
        </div>
        <div role="grid" aria-label="Daily heatmap" className="flex" style={{ gap: GAP }}>
          {grid.weeks.map((week, col) => (
            <div role="row" key={col} className="flex flex-col" style={{ gap: GAP }}>
              {week.map((date, row) =>
                date ? (
                  <button
                    key={date}
                    ref={(el) => {
                      if (el) cells.current.set(date, el);
                      else cells.current.delete(date);
                    }}
                    role="gridcell"
                    type="button"
                    tabIndex={date === focusDate ? 0 : -1}
                    aria-label={`${formatDay(date, "EEEE d MMMM yyyy")}: ${describe(date)}`}
                    onClick={() => onSelect(date)}
                    onKeyDown={(event) => onKeyDown(event, date)}
                    className={`rounded-[3px] ${levelOf(date) === -1 ? "border border-line" : "border border-black/5"}`}
                    style={{ width: CELL, height: CELL, background: levelFill(levelOf(date), hue) }}
                  />
                ) : (
                  <span key={`empty-${col}-${row}`} style={{ width: CELL, height: CELL }} aria-hidden />
                ),
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function HeatmapLegend({ hue }: { hue?: number }) {
  return (
    <div className="flex items-center justify-end gap-1 text-xs text-muted" aria-hidden>
      <span className="mr-1">Less</span>
      {([0, 1, 2, 3, 4] as const).map((level) => (
        <span
          key={level}
          className="rounded-[3px] border border-black/5"
          style={{ width: CELL, height: CELL, background: levelFill(level, hue) }}
        />
      ))}
      <span className="ml-1">More</span>
    </div>
  );
}
