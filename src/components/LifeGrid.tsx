"use client";

import { memo, type MouseEvent } from "react";
import { boxPosition, lifeLayout, rowAge, type LifeUnit } from "@/domain/life";
import { scoreToLevel } from "@/domain/levels";
import { levelFill } from "@/lib/colors";

/** Geometry per perspective, in SVG units. */
export const GRID_GEOMETRY: Record<LifeUnit, { cell: number; gap: number; left: number; top: number; split: number }> = {
  weeks: { cell: 6, gap: 1.6, left: 26, top: 24, split: 0 },
  months: { cell: 12, gap: 2.6, left: 24, top: 22, split: 6 },
  years: { cell: 30, gap: 6, left: 26, top: 22, split: 0 },
};

export function boxXY(unit: LifeUnit, index: number) {
  const g = GRID_GEOMETRY[unit];
  const { row, col } = boxPosition(unit, index);
  const step = g.cell + g.gap;
  // months: a little extra space between the two years in a row
  const x = g.left + col * step + (unit === "months" && col >= 12 ? g.split : 0);
  return { x, y: g.top + row * step };
}

interface LifeGridProps {
  unit: LifeUnit;
  lifeYears: number;
  current: number;
  /** Average day score per box, when colouring tracked boxes; null when off. */
  tracked: Map<number, { avg: number; days: number }> | null;
  selected: number | null;
  onSelect?: (index: number) => void;
  label: string;
}

/**
 * The life calendar. Lived boxes are filled, the current one is red, the ones
 * ahead are outlines. Tracked boxes take the colour of their average day score.
 */
export function LifeGrid({ unit, lifeYears, current, tracked, selected, onSelect, label }: LifeGridProps) {
  const g = GRID_GEOMETRY[unit];
  const { rows, cols } = lifeLayout(unit, lifeYears);
  const step = g.cell + g.gap;
  const width = g.left + cols * step - g.gap + (unit === "months" ? g.split : 0) + 4;
  const height = g.top + rows * step - g.gap + 4;

  const onClick = (event: MouseEvent<SVGSVGElement>) => {
    const value = (event.target as Element).getAttribute("data-i");
    if (value !== null) onSelect?.(Number(value));
  };

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="block h-auto w-full select-none"
      role="img"
      aria-label={label}
      onClick={onClick}
    >
      <Axis unit={unit} rows={rows} cols={cols} />
      <Boxes unit={unit} lifeYears={lifeYears} current={current} tracked={tracked} />
      {selected !== null && selected >= 0 && <Selection unit={unit} index={selected} />}
    </svg>
  );
}

const Boxes = memo(function Boxes({
  unit,
  lifeYears,
  current,
  tracked,
}: Pick<LifeGridProps, "unit" | "lifeYears" | "current" | "tracked">) {
  const { total } = lifeLayout(unit, lifeYears);
  const { cell } = GRID_GEOMETRY[unit];
  const radius = unit === "weeks" ? 0.8 : unit === "months" ? 1.8 : 4;
  const boxes = [];
  for (let i = 0; i < total; i += 1) {
    const { x, y } = boxXY(unit, i);
    let fill = "transparent";
    let stroke = "var(--life-ahead)";
    if (i < current) {
      const t = tracked?.get(i);
      fill = t ? levelFill(scoreToLevel(t.avg)) : "var(--life-lived)";
      stroke = t ? "var(--bar-stroke)" : "var(--life-lived)";
    } else if (i === current) {
      fill = "var(--danger)";
      stroke = "var(--danger)";
    }
    boxes.push(
      <rect
        key={i}
        data-i={i}
        x={x}
        y={y}
        width={cell}
        height={cell}
        rx={radius}
        fill={fill}
        stroke={stroke}
        strokeWidth={unit === "weeks" ? 0.55 : 0.9}
      />,
    );
  }
  return <g className="cursor-pointer">{boxes}</g>;
});

function Selection({ unit, index }: { unit: LifeUnit; index: number }) {
  const { cell } = GRID_GEOMETRY[unit];
  const { x, y } = boxXY(unit, index);
  const pad = unit === "weeks" ? 1.4 : 2.4;
  return (
    <rect
      x={x - pad}
      y={y - pad}
      width={cell + pad * 2}
      height={cell + pad * 2}
      rx={unit === "weeks" ? 1.6 : 3}
      fill="none"
      stroke="var(--focus)"
      strokeWidth={unit === "weeks" ? 1 : 1.6}
      pointerEvents="none"
    />
  );
}

function Axis({ unit, rows, cols }: { unit: LifeUnit; rows: number; cols: number }) {
  const g = GRID_GEOMETRY[unit];
  const step = g.cell + g.gap;
  const font = unit === "years" ? 9.5 : unit === "months" ? 7.5 : 8;

  const colTicks =
    unit === "weeks"
      ? [1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50]
      : unit === "months"
        ? [1, 6, 12, 13, 18, 24]
        : Array.from({ length: cols }, (_, i) => i + 1);
  const colLabel = (n: number) => (unit === "months" ? String(n > 12 ? n - 12 : n) : unit === "years" ? `+${n - 1}` : String(n));
  const rowEvery = unit === "weeks" ? 5 : unit === "months" ? 5 : 1;

  return (
    <g fill="var(--muted)" fontSize={font} aria-hidden>
      {colTicks.map((n) => {
        const x = g.left + (n - 1) * step + g.cell / 2 + (unit === "months" && n > 12 ? g.split : 0);
        return (
          <text key={`c${n}`} x={x} y={g.top - 5} textAnchor="middle">
            {colLabel(n)}
          </text>
        );
      })}
      {Array.from({ length: rows }, (_, r) => r)
        .filter((r) => r % rowEvery === 0)
        .map((r) => (
          <text key={`r${r}`} x={g.left - 5} y={g.top + r * step + g.cell / 2 + font / 3} textAnchor="end">
            {rowAge(unit, r)}
          </text>
        ))}
    </g>
  );
}

/** Legend shared by the Life page and the Home card. */
export function LifeLegend({ singular, showTracked }: { singular: string; showTracked: boolean }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted" aria-label="Legend">
      <li className="flex items-center gap-1.5">
        <span className="size-3 rounded-sm" style={{ background: "var(--life-lived)" }} /> Lived
      </li>
      {showTracked && (
        <li className="flex items-center gap-1.5">
          {[1, 2, 3, 4].map((l) => (
            <span key={l} className="size-3 rounded-sm" style={{ background: `var(--level-${l})` }} />
          ))}
          Tracked (day score)
        </li>
      )}
      <li className="flex items-center gap-1.5">
        <span className="size-3 rounded-sm" style={{ background: "var(--danger)" }} /> This {singular}
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-3 rounded-sm border" style={{ borderColor: "var(--life-ahead)" }} /> Ahead
      </li>
    </ul>
  );
}

