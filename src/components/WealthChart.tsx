"use client";

import type { KeyboardEvent } from "react";
import { DIMENSIONS, type DimensionId } from "@/domain/dimensions";
import { levelLabel, scoreToLevel } from "@/domain/levels";
import type { Scores } from "@/domain/scoring";
import { levelFill } from "@/lib/colors";

interface WealthChartProps {
  values: Scores;
  threshold: number;
  /** Makes each bar a button (Home). Leave out for read-only charts (Insights). */
  onSelect?: (id: DimensionId) => void;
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
export function WealthChart({ values, threshold, onSelect, label, valueCaption = "score" }: WealthChartProps) {
  const thresholdY = y(threshold);

  return (
    <figure className="m-0">
      <svg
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
          const value = values[dim.id];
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
            }
          };

          return (
            <g
              key={dim.id}
              {...(onSelect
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
                  fill="transparent"
                />
              )}
              {logged ? (
                <>
                  <rect
                    key={`${dim.id}-${value}`}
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
