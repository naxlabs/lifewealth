import type { jsPDF } from "jspdf";
import { formatDay, type DateKey } from "@/domain/dates";
import { boxPosition, lifeLayout, lifeStats, rowAge, type LifeUnit } from "@/domain/life";
import { scoreToLevel } from "@/domain/levels";
import { createDoc, DANGER, drawFooters, drawHeader, INK, levelHex, LEVEL_HEX, MUTED, PAGE, type Assets } from "./common";

export interface LifeReportInput {
  unit: LifeUnit;
  birthDate: DateKey;
  lifeYears: number;
  today: DateKey;
  displayName: string;
  /** Average day score per box; null to leave tracked boxes uncoloured. */
  tracked: Map<number, { avg: number; days: number }> | null;
  assets: Assets;
}

const LIVED = "#8c959f";
const AHEAD = "#c4cbd3";
const LABEL: Record<LifeUnit, string> = { weeks: "Weeks", months: "Months", years: "Years" };
const AXIS: Record<LifeUnit, string> = {
  weeks: "Week of the year",
  months: "Month of the year (2 years per row)",
  years: "Year in the decade",
};
const nf = new Intl.NumberFormat("en");

/** One-page A4 life calendar in weeks, months or years, fitted to the page. */
export async function buildLifeReport(input: LifeReportInput): Promise<jsPDF> {
  const { unit, birthDate, lifeYears, today } = input;
  const label = LABEL[unit];
  const doc = await createDoc(`A ${lifeYears}-Year Human Life in ${label}`);
  const name = input.displayName.trim();
  const stats = lifeStats(unit, birthDate, lifeYears, today);

  let y = drawHeader(
    doc,
    input.assets,
    `A ${lifeYears}-Year Human Life in `,
    `${name ? `${name} - ` : ""}born ${formatDay(birthDate, "d MMMM yyyy")} - as of ${formatDay(today, "d MMMM yyyy")}`,
    label,
  );

  // Progress line instead of cards, to leave the page to the grid.
  doc.setFont("helvetica", "bold").setFontSize(11).setTextColor(INK);
  const progress = `${stats.percent}% lived  -  age ${stats.ageYears}  -  ${nf.format(stats.lived)} ${unit} lived, ${nf.format(stats.remaining)} ahead of ${nf.format(stats.total)}`;
  doc.text(progress, PAGE.margin, y);
  const barY = y + 3;
  const barW = PAGE.w - PAGE.margin * 2;
  doc.setFillColor("#eef1f4").roundedRect(PAGE.margin, barY, barW, 2.2, 1.1, 1.1, "F");
  doc.setFillColor("#1f883d").roundedRect(PAGE.margin, barY, Math.max(2.2, (barW * stats.percent) / 100), 2.2, 1.1, 1.1, "F");
  y = barY + 12;

  // Fit the grid between the progress bar and the legend.
  const { rows, cols, total } = lifeLayout(unit, lifeYears);
  const labelW = 9;
  const splitGap = unit === "months" ? 1 : 0;
  const availW = PAGE.w - PAGE.margin * 2 - labelW;
  const availH = PAGE.h - 34 - y;
  const step = Math.min((availW - splitGap) / cols, availH / rows, unit === "years" ? 14 : 8);
  const gap = step * (unit === "weeks" ? 0.22 : 0.18);
  const cell = step - gap;
  const gridW = cols * step - gap + splitGap;
  const x0 = PAGE.margin + labelW + (availW - gridW) / 2;
  const y0 = y;

  // Axis labels
  doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(MUTED);
  doc.text(`${AXIS[unit]}  >`, x0, y0 - 6);
  doc.text("Age", x0 - labelW + 1, y0 - 6);
  const font = unit === "years" ? 7 : Math.max(4.6, Math.min(6.5, step * 2.4));
  doc.setFontSize(font);
  const colTicks =
    unit === "weeks" ? [1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50] : unit === "months" ? [1, 6, 12, 13, 18, 24] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  for (const n of colTicks) {
    const cx = x0 + (n - 1) * step + cell / 2 + (unit === "months" && n > 12 ? splitGap : 0);
    const text = unit === "months" ? String(n > 12 ? n - 12 : n) : unit === "years" ? `+${n - 1}` : String(n);
    doc.text(text, cx, y0 - 1.5, { align: "center" });
  }
  const rowEvery = unit === "years" ? 1 : 5;
  for (let r = 0; r < rows; r += rowEvery) {
    doc.text(String(rowAge(unit, r)), x0 - 1.8, y0 + r * step + cell / 2 + font * 0.12, { align: "right" });
  }

  // Boxes
  // Weeks: 4,680 tiny boxes, plain squares keep the file small; larger boxes get rounded corners.
  const radius = unit === "weeks" ? 0 : Math.min(0.6, cell * 0.18);
  const box = (bx: number, by: number, style: "F" | "S") =>
    radius === 0 ? doc.rect(bx, by, cell, cell, style) : doc.roundedRect(bx, by, cell, cell, radius, radius, style);
  doc.setLineWidth(unit === "weeks" ? 0.12 : 0.2);
  for (let i = 0; i < total; i += 1) {
    const { row, col } = boxPosition(unit, i);
    const bx = x0 + col * step + (unit === "months" && col >= 12 ? splitGap : 0);
    const by = y0 + row * step;
    if (i < stats.current) {
      const t = input.tracked?.get(i);
      const fill = (t && levelHex(scoreToLevel(t.avg))) || LIVED;
      doc.setFillColor(fill);
      box(bx, by, "F");
    } else if (i === stats.current) {
      doc.setFillColor(DANGER);
      box(bx, by, "F");
    } else {
      doc.setDrawColor(AHEAD);
      box(bx, by, "S");
    }
  }

  // Legend
  const ly = y0 + rows * step + 6;
  let lx = x0;
  const swatch = (fill: string | null, text: string, stroke?: string) => {
    if (fill) doc.setFillColor(fill).rect(lx, ly - 2.6, 3, 3, "F");
    if (stroke) doc.setDrawColor(stroke).setLineWidth(0.25).rect(lx, ly - 2.6, 3, 3, "S");
    const offset = fill || stroke ? 4.5 : 0.5;
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(MUTED).text(text, lx + offset, ly);
    lx += offset + doc.getTextWidth(text) + 6;
  };
  const singular = unit.slice(0, -1);
  swatch(LIVED, "Lived");
  if (input.tracked) {
    [1, 2, 3, 4].forEach((l) => {
      doc.setFillColor(LEVEL_HEX[l as 1 | 2 | 3 | 4]).rect(lx, ly - 2.6, 3, 3, "F");
      lx += 3.6;
    });
    lx += 1;
    swatch(null, "Tracked (day score)");
  }
  swatch(DANGER, `This ${singular}`);
  swatch(null, "Ahead", AHEAD);

  drawFooters(doc, input.assets, `created ${formatDay(today, "d MMM yyyy")}`);
  return doc;
}
