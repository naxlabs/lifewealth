"use client";

import { hostOf, site } from "@/config/site";
import { DIMENSIONS } from "@/domain/dimensions";
import { scoreToLevel } from "@/domain/levels";
import type { Scores } from "@/domain/scoring";

export type ShareFormat = "square" | "story";
export type ShareTheme = "dark" | "light";

export interface ShareImageInput {
  format: ShareFormat;
  theme: ShareTheme;
  title: string;
  dateLabel: string;
  scores: Scores;
  threshold: number;
  statusText: string;
  fulfilled: boolean;
}

export const SHARE_SIZES: Record<ShareFormat, { w: number; h: number }> = {
  square: { w: 1080, h: 1080 }, // feeds (Instagram, Facebook, LinkedIn, X)
  story: { w: 1080, h: 1920 }, // stories and status (Instagram, WhatsApp, Facebook)
};

const PALETTE = {
  dark: {
    bg: "#0d1117",
    fg: "#e6edf3",
    muted: "#8d96a0",
    line: "#30363d",
    accent: "#3fb950",
    warning: "#d29922",
    stroke: "#3fb950",
    link: "#58a6ff",
    levels: ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"],
  },
  light: {
    bg: "#ffffff",
    fg: "#1f2328",
    muted: "#59636e",
    line: "#d0d7de",
    accent: "#1f883d",
    warning: "#9a6700",
    stroke: "#1a7f37",
    link: "#0969da",
    levels: ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"],
  },
} as const;

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, Math.max(h, 0.1) / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/** Shrinks the font until the text fits the width. */
function fitText(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, maxWidth: number) {
  let s = size;
  ctx.font = `${weight} ${s}px ${FONT}`;
  while (ctx.measureText(text).width > maxWidth && s > 18) {
    s -= 2;
    ctx.font = `${weight} ${s}px ${FONT}`;
  }
  return s;
}

/**
 * Draws the day's "Wealth (Name · Today)" card: the five bars against the Avg
 * line, the status, and the brand of the app and its maker. Drawn on the device
 * with the Canvas API; nothing is uploaded. Notes are never included.
 */
export async function renderShareImage(input: ShareImageInput): Promise<Blob> {
  const { w, h } = SHARE_SIZES[input.format];
  const c = PALETTE[input.theme];
  const story = input.format === "story";
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");

  const { maker } = site;
  const [icon, logo] = await Promise.all([
    loadImage("/icons/icon-512.png"),
    maker ? loadImage(maker.logo[input.theme]) : null,
  ]);

  const pad = 80;
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, w, h);
  ctx.textBaseline = "alphabetic";

  // Brand row
  let y = story ? 150 : 110;
  if (icon) {
    ctx.save();
    roundRect(ctx, pad, y - 58, 76, 76, 18);
    ctx.clip();
    ctx.drawImage(icon, pad, y - 58, 76, 76);
    ctx.restore();
  }
  ctx.fillStyle = c.fg;
  ctx.font = `700 40px ${FONT}`;
  ctx.fillText(site.name, pad + 96, y - 8);
  ctx.fillStyle = c.muted;
  ctx.font = `400 26px ${FONT}`;
  ctx.fillText(hostOf(site.url), pad + 96, y + 26);

  // Title and date
  y += story ? 190 : 140;
  ctx.fillStyle = c.fg;
  fitText(ctx, input.title, 800, story ? 76 : 64, w - pad * 2);
  ctx.fillText(input.title, pad, y);
  ctx.fillStyle = c.muted;
  ctx.font = `400 ${story ? 38 : 32}px ${FONT}`;
  ctx.fillText(input.dateLabel, pad, y + (story ? 62 : 52));

  // Chart: fixed 0-100 scale, Avg line drawn over the bars
  const chartTop = y + (story ? 190 : 130);
  const chartBottom = story ? h - 520 : h - 330;
  const left = pad + 110;
  const right = w - pad;
  const plotH = chartBottom - chartTop;
  const slot = (right - left) / DIMENSIONS.length;
  const barW = slot * 0.56;
  const yOf = (score: number) => chartBottom - (score / 100) * plotH;

  ctx.strokeStyle = c.line;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(left, chartBottom);
  ctx.lineTo(right, chartBottom);
  ctx.stroke();

  ctx.textAlign = "center";
  DIMENSIONS.forEach((dim, i) => {
    const cx = left + slot * i + slot / 2;
    const value = input.scores[dim.id];
    if (value !== undefined) {
      const level = scoreToLevel(value);
      ctx.fillStyle = level === -1 ? c.bg : c.levels[level];
      ctx.strokeStyle = c.stroke;
      ctx.lineWidth = 3;
      roundRect(ctx, cx - barW / 2, yOf(value), barW, Math.max(chartBottom - yOf(value), 4), 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = value < input.threshold ? c.warning : c.fg;
      ctx.font = `800 ${story ? 46 : 40}px ${FONT}`;
      ctx.fillText(String(value), cx, yOf(value) - 18);
    } else {
      ctx.setLineDash([10, 8]);
      ctx.strokeStyle = c.muted;
      ctx.lineWidth = 3;
      roundRect(ctx, cx - barW / 2, chartBottom - 70, barW, 70, 12);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = c.fg;
    ctx.font = `500 ${story ? 30 : 27}px ${FONT}`;
    if (dim.id === "spiritual") {
      ctx.fillText("Spiritual", cx, chartBottom + 44);
      ctx.fillText("fulfillment", cx, chartBottom + 78);
    } else {
      ctx.fillText(dim.label, cx, chartBottom + 44);
    }
  });

  ctx.strokeStyle = c.fg;
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 14]);
  ctx.beginPath();
  ctx.moveTo(left - 10, yOf(input.threshold));
  ctx.lineTo(right, yOf(input.threshold));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.textAlign = "right";
  ctx.fillStyle = c.fg;
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText(`Avg ${input.threshold}`, left - 22, yOf(input.threshold) + 10);

  // Status
  ctx.textAlign = "left";
  const statusY = chartBottom + (story ? 200 : 130);
  ctx.fillStyle = input.fulfilled ? c.accent : c.fg;
  fitText(ctx, input.statusText, 700, story ? 44 : 36, w - pad * 2);
  ctx.fillText(input.statusText, pad, statusY);

  // Footer: the maker's logo and website
  const footY = h - (story ? 120 : 70);
  ctx.strokeStyle = c.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, footY - 56);
  ctx.lineTo(w - pad, footY - 56);
  ctx.stroke();
  ctx.fillStyle = c.muted;
  ctx.font = `400 28px ${FONT}`;
  ctx.fillText("Balance your five kinds of wealth", pad, footY);
  if (maker && logo) {
    const lh = 34;
    const lw = (logo.width / logo.height) * lh;
    ctx.drawImage(logo, w - pad - lw, footY - 44, lw, lh);
    ctx.textAlign = "right";
    ctx.fillText("by", w - pad - lw - 12, footY - 18);
    ctx.fillStyle = c.link;
    ctx.font = `600 24px ${FONT}`;
    ctx.fillText(hostOf(maker.url), w - pad, footY + 18);
  }

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not create the image"))), "image/png"),
  );
}
