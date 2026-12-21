"use client";

import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { DIMENSIONS, type DimensionId } from "@/domain/dimensions";
import { levelLabel, normalizeScore, scoreToLevel } from "@/domain/levels";
import type { Scores } from "@/domain/scoring";
import { levelFill } from "@/lib/colors";
import { haptic } from "@/lib/device";

interface WealthChartProps {
  values: Scores;
  threshold: number;
  /** Makes each bar a button (Home). Leave out for read-only charts (Insights). */
  onSelect?: (id: DimensionId) => void;
  /**
   * Lets the user adjust a bar directly: drag it up or down, or focus it and
   * use the arrow keys. Called once per change with the snapped value.
   */
  onAdjust?: (id: DimensionId, value: number) => void;
  /** Accessible name of the chart, e.g. "Wealth today". */
  label: string;
  /** Unit shown in the screen-reader table, e.g. "average". */
  valueCaption?: string;
}

const W = 360;
const H = 292;
const LEFT = 60;
const RIGHT = 8;
const TOP = 30;
const BOTTOM = 54;
const PLOT_H = H - TOP - BOTTOM;
const SLOT = (W - LEFT - RIGHT) / DIMENSIONS.length;
const BAR_W = 40;
const BASE_Y = TOP + PLOT_H;

const y = (score: number) => TOP + (1 - score / 100) * PLOT_H;

function formatValue(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/**
 * "Wealth (Name · Today)": five bars on a fixed 0–100 scale against a dashed
 * Avg threshold line, as in the original notebook sketch. Never auto-scaled,
 * so a short bar always means a low score.
 */
interface Gesture {
  id: DimensionId;
  pointerId: number;
  x: number;
  y: number;
  mode: "pending" | "drag" | "swipe";
}

const KEY_STEPS: Record<string, number> = {
  ArrowUp: 5,
  ArrowRight: 5,
  ArrowDown: -5,
  ArrowLeft: -5,
  PageUp: 20,
  PageDown: -20,
};

export function WealthChart({ values, threshold, onSelect, onAdjust, label, valueCaption = "score" }: WealthChartProps) {
  const thresholdY = y(threshold);
  const svgRef = useRef<SVGSVGElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const [drag, setDrag] = useState<{ id: DimensionId; value: number } | null>(null);
  // Values set with the keyboard show at once, before the save comes back.
  const [optimistic, setOptimistic] = useState<{ values: Scores; pending: Partial<Record<DimensionId, number>> }>({
    values,
    pending: {},
  });
  if (optimistic.values !== values) {
    // New data from the database: drop pending values it has caught up with.
    const pending = { ...optimistic.pending };
    for (const id of Object.keys(pending) as DimensionId[]) if (values[id] === pending[id]) delete pending[id];
    setOptimistic({ values, pending });
  }
  const hintId = useId();

  /** Score under the pointer, snapped to steps of 5. */
  const scoreAt = (clientY: number): number => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.height === 0) return 0;
    const svgY = ((clientY - rect.top) / rect.height) * H;
    return normalizeScore((1 - (svgY - TOP) / PLOT_H) * 100);
  };

  const onPointerDown = (event: PointerEvent<SVGGElement>, id: DimensionId) => {
    if (event.button !== 0) return;
    gesture.current = { id, pointerId: event.pointerId, x: event.clientX, y: event.clientY, mode: "pending" };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<SVGGElement>) => {
    const g = gesture.current;
    if (!g || g.pointerId !== event.pointerId) return;
    const dx = event.clientX - g.x;
    const dy = event.clientY - g.y;
    if (g.mode === "pending") {
      // Vertical movement adjusts the bar; horizontal is left to the day swipe.
      if (Math.abs(dy) > 6 && Math.abs(dy) >= Math.abs(dx)) g.mode = "drag";
      else if (Math.abs(dx) > 10) g.mode = "swipe";
    }
    if (g.mode === "drag") {
      const next = scoreAt(event.clientY);
      setDrag((current) => {
        if (current?.id === g.id && current.value === next) return current;
        if (scoreToLevel(current?.value) !== scoreToLevel(next)) haptic(6);
        return { id: g.id, value: next };
      });
    }
  };

  const onPointerUp = (event: PointerEvent<SVGGElement>) => {
    const g = gesture.current;
    if (!g || g.pointerId !== event.pointerId) return;
    gesture.current = null;
    if (g.mode === "pending") {
      onSelect?.(g.id); // a tap opens the detailed sheet, as before
    } else if (g.mode === "drag") {
      const value = scoreAt(event.clientY);
      onAdjust?.(g.id, value);
      haptic();
    }
    setDrag(null);
  };

  const onPointerCancel = () => {
    gesture.current = null;
    setDrag(null);
  };

  return (
    <figure className="m-0">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full select-none"
        role={onSelect ? "group" : "img"}
        aria-label={label}
      >
        {/* scale */}
        <line x1={LEFT} x2={W - RIGHT} y1={BASE_Y} y2={BASE_Y} stroke="var(--line)" strokeWidth={1.25} />
        <text x={LEFT - 8} y={y(100) + 4} textAnchor="end" fontSize={11} fill="var(--muted)">
          100
        </text>
        <text x={LEFT - 8} y={BASE_Y + 4} textAnchor="end" fontSize={11} fill="var(--muted)">
          0
        </text>

        {DIMENSIONS.map((dim, i) => {
          const value = drag?.id === dim.id ? drag.value : (optimistic.pending[dim.id] ?? values[dim.id]);
          const cx = LEFT + SLOT * i + SLOT / 2;
          const logged = value !== undefined;
          const below = logged && value < threshold;
          const ariaLabel = logged
            ? `${dim.label}, ${formatValue(value)} of 100, ${levelLabel(value)}, ${below ? "below" : "at or above"} the Avg threshold of ${threshold}`
            : `${dim.label}, not scored yet`;

          const onKeyDown = (event: KeyboardEvent<SVGGElement>) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onSelect?.(dim.id);
              return;
            }
            if (!onAdjust) return;
            const step = KEY_STEPS[event.key];
            let next: number | undefined;
            if (step !== undefined) next = normalizeScore((value ?? 0) + step);
            else if (event.key === "Home") next = 0;
            else if (event.key === "End") next = 100;
            if (next === undefined) return;
            event.preventDefault();
            setOptimistic((o) => ({ ...o, pending: { ...o.pending, [dim.id]: next } }));
            onAdjust(dim.id, next);
          };

          return (
            <g
              key={dim.id}
              {...(onSelect && onAdjust
                ? {
                    role: "slider",
                    tabIndex: 0,
                    "aria-label": dim.label,
                    "aria-valuemin": 0,
                    "aria-valuemax": 100,
                    "aria-valuenow": value,
                    "aria-valuetext": ariaLabel,
                    "aria-describedby": hintId,
                    onPointerDown: (event: PointerEvent<SVGGElement>) => onPointerDown(event, dim.id),
                    onPointerMove,
                    onPointerUp,
                    onPointerCancel,
                    onKeyDown,
                    style: { touchAction: "none" },
                  }
                : onSelect
                  ? {
                      role: "button",
                      tabIndex: 0,
                      "aria-label": `${ariaLabel}. Tap to score.`,
                      onClick: () => onSelect(dim.id),
                      onKeyDown,
                    }
                  : {})}
            >
              {onSelect && (
                <rect
                  className="bar-hit"
                  x={cx - SLOT / 2 + 2}
                  y={TOP - 24}
                  width={SLOT - 4}
                  height={PLOT_H + 24 + BOTTOM - 4}
                  rx={10}
                  fill={drag?.id === dim.id ? "var(--surface)" : "transparent"}
                />
              )}
              {logged ? (
                <>
                  <rect
                    className="bar-rect"
                    x={cx - BAR_W / 2}
                    y={y(value)}
                    width={BAR_W}
                    height={Math.max(BASE_Y - y(value), 1.5)}
                    rx={5}
                    fill={levelFill(scoreToLevel(value))}
                    stroke="var(--bar-stroke)"
                    strokeWidth={1.25}
                  />
                  <text
                    x={cx}
                    y={y(value) - 8}
                    textAnchor="middle"
                    fontSize={15}
                    fontWeight={650}
                    fill={below ? "var(--warning)" : "var(--fg)"}
                  >
                    {formatValue(value)}
                  </text>
                </>
              ) : (
                <>
                  <rect
                    x={cx - BAR_W / 2}
                    y={BASE_Y - 40}
                    width={BAR_W}
                    height={40}
                    rx={5}
                    fill="none"
                    stroke="var(--muted)"
                    strokeDasharray="4 3"
                  />
                  <text x={cx} y={BASE_Y - 15} textAnchor="middle" fontSize={18} fill="var(--muted)">
                    {onSelect ? "+" : "–"}
                  </text>
                </>
              )}
              <text x={cx} y={BASE_Y + 20} textAnchor="middle" fontSize={12} fill="var(--fg)">
                {dim.id === "spiritual" ? (
                  <>
                    <tspan x={cx}>Spiritual</tspan>
                    <tspan x={cx} dy={15}>
                      fulfillment
                    </tspan>
                  </>
                ) : (
                  dim.label
                )}
              </text>
            </g>
          );
        })}

        {/* Avg threshold line, drawn over the bars like the sketch */}
        <line
          x1={LEFT}
          x2={W - RIGHT}
          y1={thresholdY}
          y2={thresholdY}
          stroke="var(--fg)"
          strokeWidth={1.25}
          strokeDasharray="6 5"
          pointerEvents="none"
        />
        <text x={LEFT - 8} y={thresholdY + 4} textAnchor="end" fontSize={12} fontWeight={650} fill="var(--fg)">
          Avg {threshold}
        </text>
      </svg>

      {onAdjust && (
        <p id={hintId} className="sr-only">
          Use the up and down arrow keys to change the score in steps of 5, or press Enter for details and notes.
        </p>
      )}
      <table className="sr-only">
        <caption>{label}</caption>
        <thead>
          <tr>
            <th scope="col">Area</th>
            <th scope="col">{valueCaption}</th>
            <th scope="col">Level</th>
          </tr>
        </thead>
        <tbody>
          {DIMENSIONS.map((dim) => (
            <tr key={dim.id}>
              <th scope="row">{dim.label}</th>
              <td>{values[dim.id] !== undefined ? formatValue(values[dim.id]!) : "not scored"}</td>
              <td>{levelLabel(values[dim.id])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
