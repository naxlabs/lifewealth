import type { jsPDF } from "jspdf";
import { site } from "@/config/site";
import { balanceIndex, changeVs, fulfilledCount, periodAverages, type DayScores } from "@/domain/aggregates";
import { daysBetween, formatDay, rangeKeys, type DateKey } from "@/domain/dates";
import { DIMENSIONS, type DimensionId } from "@/domain/dimensions";
import { levelLabel, scoreToLevel } from "@/domain/levels";
import { dayScore, dayStatus, isFulfilled, type Scores } from "@/domain/scoring";
import { statusMessage } from "@/domain/status";
import type { EntryDoc } from "@/db/schema";
import { scoresOf } from "@/db/entries";
import {
  ACCENT,
  createDoc,
  drawFooters,
  drawHeader,
  ensureSpace,
  INK,
  levelHex,
  LINE,
  MUTED,
  PAGE,
  pdfText,
  sectionTitle,
  WARNING,
  type Assets,
} from "./common";

export type ReportKind = "day" | "week" | "month";

export interface WealthReportInput {
  kind: ReportKind;
  from: DateKey;
  to: DateKey;
  label: string;
  /** Entries for the period. */
  entries: EntryDoc[];
  /** Entries for the previous period (week and month reports). */
  previous: EntryDoc[];
  displayName: string;
  threshold: number;
  counted: readonly DimensionId[];
  today: DateKey;
  assets: Assets;
}

const TITLES: Record<ReportKind, string> = { day: "Daily report", week: "Weekly report", month: "Monthly report" };

const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

/** Five bars on a fixed 0-100 scale with the dashed Avg line, like the Home chart. */
function drawBarChart(doc: jsPDF, values: Scores, threshold: number, top: number): number {
  const left = PAGE.margin + 14;
  const right = PAGE.w - PAGE.margin;
  const plotH = 62;
  const base = top + plotH;
  const slot = (right - left) / DIMENSIONS.length;
  const barW = slot * 0.5;
  const yOf = (s: number) => base - (s / 100) * plotH;

  doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(MUTED);
  doc.text("100", left - 3, yOf(100) + 1, { align: "right" });
  doc.text("0", left - 3, base + 1, { align: "right" });
  doc.setDrawColor(LINE).setLineWidth(0.3).line(left, base, right, base);

  DIMENSIONS.forEach((dim, i) => {
    const cx = left + slot * i + slot / 2;
    const value = values[dim.id];
    if (value !== undefined) {
      const fill = levelHex(scoreToLevel(value)) ?? "#ffffff";
      doc.setFillColor(fill).setDrawColor("#1a7f37").setLineWidth(0.3);
      doc.roundedRect(cx - barW / 2, yOf(value), barW, Math.max(base - yOf(value), 0.4), 1, 1, "FD");
      doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(value < threshold ? WARNING : INK);
      doc.text(fmt(value), cx, yOf(value) - 2, { align: "center" });
    } else {
      doc.setDrawColor(MUTED).setLineWidth(0.25).setLineDashPattern([1, 1], 0);
      doc.roundedRect(cx - barW / 2, base - 10, barW, 10, 1, 1, "S");
      doc.setLineDashPattern([], 0);
      doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(MUTED).text("-", cx, base - 4, { align: "center" });
    }
    doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(INK);
    const lines = dim.id === "spiritual" ? ["Spiritual", "fulfillment"] : [dim.label];
    doc.text(lines, cx, base + 5, { align: "center" });
  });

  // Avg threshold line over the bars
  doc.setDrawColor(INK).setLineWidth(0.35).setLineDashPattern([2, 1.6], 0);
  doc.line(left, yOf(threshold), right, yOf(threshold));
  doc.setLineDashPattern([], 0);
  doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(INK);
  doc.text(`Avg ${threshold}`, left - 3, yOf(threshold) + 1, { align: "right" });

  return base + 16;
}

function drawStats(doc: jsPDF, stats: { label: string; value: string }[], y: number): number {
  const gap = 4;
  const w = (PAGE.w - PAGE.margin * 2 - gap * (stats.length - 1)) / stats.length;
  stats.forEach((s, i) => {
    const x = PAGE.margin + i * (w + gap);
    doc.setDrawColor(LINE).setFillColor("#f6f8fa").setLineWidth(0.25).roundedRect(x, y, w, 17, 2, 2, "FD");
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(MUTED).text(pdfText(s.label), x + 3.5, y + 5.5);
    doc.setFont("helvetica", "bold").setFontSize(13).setTextColor(INK).text(pdfText(s.value), x + 3.5, y + 13);
  });
  return y + 24;
}

/** Per-day table for week and month reports; cells are tinted with the score's colour level. */
function drawDayTable(doc: jsPDF, days: DateKey[], byDate: Map<DateKey, EntryDoc>, input: WealthReportInput, y: number) {
  const cols = [
    { label: "Date", w: 34 },
    ...DIMENSIONS.map((d) => ({ label: d.short, w: 18 })),
    { label: "Day", w: 18 },
    { label: "Fulfilled", w: 0 },
  ];
  const total = PAGE.w - PAGE.margin * 2;
  const fixed = cols.reduce((a, c) => a + c.w, 0);
  cols[cols.length - 1]!.w = total - fixed;
  const rowH = 6.2;

  const header = (top: number) => {
    let x = PAGE.margin;
    doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(MUTED);
    for (const c of cols) {
      doc.text(c.label, c.label === "Date" ? x + 1.5 : x + c.w / 2, top + 4, { align: c.label === "Date" ? "left" : "center" });
      x += c.w;
    }
    doc.setDrawColor(LINE).setLineWidth(0.3).line(PAGE.margin, top + rowH, PAGE.w - PAGE.margin, top + rowH);
    return top + rowH;
  };

  y = header(y);
  for (const date of days) {
    if (y + rowH > PAGE.h - 22) {
      doc.addPage();
      y = header(PAGE.margin + 4);
    }
    const scores = scoresOf(byDate.get(date));
    const fulfilled = isFulfilled(scores, input.threshold, input.counted);
    const score = dayScore(scores);
    let x = PAGE.margin;
    doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(INK);
    doc.text(formatDay(date, "EEE d MMM"), x + 1.5, y + 4.2);
    x += cols[0]!.w;
    const cells: (number | undefined)[] = [...DIMENSIONS.map((d) => scores[d.id]), score];
    cells.forEach((v, i) => {
      const w = cols[i + 1]!.w;
      const fill = levelHex(scoreToLevel(v));
      if (fill) doc.setFillColor(fill).rect(x + 1, y + 0.8, w - 2, rowH - 1.6, "F");
      const level = scoreToLevel(v);
      doc.setTextColor(level >= 3 ? "#ffffff" : INK).setFont("helvetica", i === 5 ? "bold" : "normal");
      doc.text(v === undefined ? "-" : fmt(v), x + w / 2, y + 4.2, { align: "center" });
      x += w;
    });
    doc.setFont("helvetica", fulfilled ? "bold" : "normal").setTextColor(fulfilled ? ACCENT : MUTED);
    doc.text(Object.keys(scores).length === 0 ? "-" : fulfilled ? "Yes" : "No", x + cols[cols.length - 1]!.w / 2, y + 4.2, {
      align: "center",
    });
    doc.setDrawColor("#eaeef2").setLineWidth(0.15).line(PAGE.margin, y + rowH, PAGE.w - PAGE.margin, y + rowH);
    y += rowH;
  }
  return y + 8;
}

function toDays(entries: EntryDoc[]): DayScores[] {
  return entries.map((e) => ({ date: e.date, scores: scoresOf(e) }));
}

/** Builds a daily, weekly or monthly PDF report. jsPDF is loaded on demand. */
export async function buildWealthReport(input: WealthReportInput): Promise<jsPDF> {
  const name = input.displayName.trim();
  const title = TITLES[input.kind];
  const doc = await createDoc(`${site.name} ${title.toLowerCase()} - ${input.label}`);
  const subtitle = `${input.label}${name ? ` - ${name}` : ""}`;
  let y = drawHeader(doc, input.assets, title, subtitle);
  const byDate = new Map(input.entries.map((e) => [e.date, e]));

  if (input.kind === "day") {
    const entry = byDate.get(input.from);
    const scores = scoresOf(entry);
    const status = dayStatus(scores, input.threshold, input.counted);
    const score = dayScore(scores);
    y = drawStats(
      doc,
      [
        { label: "Status", value: status.fulfilled ? "Fulfilled" : "Not yet" },
        { label: "At the Avg line", value: `${status.met} of ${status.total}` },
        { label: "Day score", value: score === undefined ? "-" : fmt(score) },
      ],
      y,
    );
    doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(status.fulfilled ? ACCENT : INK);
    doc.text(pdfText(statusMessage(status, input.threshold)), PAGE.margin, y);
    y = drawBarChart(doc, scores, input.threshold, y + 8);

    y = sectionTitle(doc, "Scores and notes", ensureSpace(doc, y, 20));
    for (const dim of DIMENSIONS) {
      const value = scores[dim.id];
      const note = entry?.notes[dim.id];
      const noteLines = note ? doc.setFontSize(9).splitTextToSize(pdfText(note), PAGE.w - PAGE.margin * 2 - 10) : [];
      y = ensureSpace(doc, y, 9 + noteLines.length * 4.5);
      const fill = levelHex(scoreToLevel(value));
      if (fill) doc.setFillColor(fill).setDrawColor(LINE).rect(PAGE.margin, y - 3.4, 4, 4, "FD");
      else doc.setDrawColor(MUTED).setLineDashPattern([0.8, 0.8], 0).rect(PAGE.margin, y - 3.4, 4, 4, "S").setLineDashPattern([], 0);
      doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(INK).text(dim.label, PAGE.margin + 7, y);
      doc.setFont("helvetica", "normal").setTextColor(value !== undefined && value < input.threshold ? WARNING : INK);
      doc.text(value === undefined ? "Not scored" : `${value} - ${levelLabel(value)}`, PAGE.w - PAGE.margin, y, { align: "right" });
      y += 5;
      if (noteLines.length) {
        doc.setFontSize(9).setTextColor(MUTED).text(noteLines, PAGE.margin + 7, y);
        y += noteLines.length * 4.5;
      }
      y += 2.5;
    }
    if (entry?.dayNote) {
      y = sectionTitle(doc, "Note for the day", ensureSpace(doc, y + 2, 16));
      const lines = doc.setFont("helvetica", "normal").setFontSize(9.5).splitTextToSize(pdfText(entry.dayNote), PAGE.w - PAGE.margin * 2);
      doc.setTextColor(INK).text(lines, PAGE.margin, y);
    }
  } else {
    const end = input.to < input.today ? input.to : input.today;
    const days = rangeKeys(input.from, end);
    const current = toDays(input.entries.filter((e) => e.date >= input.from && e.date <= end));
    const averages = periodAverages(current);
    const balance = balanceIndex(averages);
    const elapsed = Math.max(0, daysBetween(input.from, end) + 1);
    y = drawStats(
      doc,
      [
        { label: "Fulfilled days", value: `${fulfilledCount(current, input.threshold, input.counted)} of ${elapsed}` },
        { label: "Balance (1.00 = even)", value: balance === undefined ? "-" : balance.toFixed(2) },
        { label: "Days logged", value: String(current.filter((d) => Object.keys(d.scores).length > 0).length) },
      ],
      y,
    );
    y = sectionTitle(doc, "Average scores", y);
    y = drawBarChart(doc, averages, input.threshold, y + 4);

    const change = changeVs(averages, periodAverages(toDays(input.previous)));
    if (Object.keys(change).length > 0) {
      y = sectionTitle(doc, `Change vs previous ${input.kind}`, ensureSpace(doc, y, 16));
      const w = (PAGE.w - PAGE.margin * 2) / DIMENSIONS.length;
      DIMENSIONS.forEach((dim, i) => {
        const d = change[dim.id];
        const x = PAGE.margin + i * w;
        doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(MUTED).text(dim.label, x, y);
        doc.setFont("helvetica", "bold").setFontSize(11);
        doc.setTextColor(d === undefined || d === 0 ? MUTED : d > 0 ? ACCENT : WARNING);
        doc.text(d === undefined ? "-" : `${d > 0 ? "+" : ""}${fmt(d)}`, x, y + 5.5);
      });
      y += 14;
    }

    y = sectionTitle(doc, "Day by day", ensureSpace(doc, y, 30));
    drawDayTable(doc, days, byDate, input, y);
  }

  drawFooters(doc, input.assets, `created ${formatDay(input.today, "d MMM yyyy")}`);
  return doc;
}
