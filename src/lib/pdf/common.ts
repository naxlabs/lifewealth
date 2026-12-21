import type { jsPDF } from "jspdf";
import type { LevelOrEmpty } from "@/domain/levels";

/** A4 portrait, millimetres. */
export const PAGE = { w: 210, h: 297, margin: 16 } as const;
export const SITE = "lifewealth.naxlabs.org";

export const INK = "#1f2328";
export const MUTED = "#59636e";
export const LINE = "#d0d7de";
export const ACCENT = "#1f883d";
export const WARNING = "#9a6700";
export const NAVY = "#0e1f33";
export const DANGER = "#cf222e";
export const ACCENT_LINK = "#0969da";

/** GitHub light contribution colours, same as the app's light theme. */
export const LEVEL_HEX = ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"] as const;

export function levelHex(level: LevelOrEmpty): string | null {
  return level === -1 ? null : LEVEL_HEX[level];
}

export interface Assets {
  icon?: Uint8Array;
  naxlabs?: Uint8Array;
}

/** Loads the brand images (precached by the service worker, so this works offline). */
export async function loadAssets(): Promise<Assets> {
  const get = async (url: string) => {
    try {
      const res = await fetch(url);
      return res.ok ? new Uint8Array(await res.arrayBuffer()) : undefined;
    } catch {
      return undefined;
    }
  };
  const [icon, naxlabs] = await Promise.all([get("/icons/icon-192.png"), get("/brand/naxlabs.png")]);
  return { icon, naxlabs };
}

/** jsPDF's built-in fonts cover Latin-1; replace anything else so text never renders as garbage. */
export function pdfText(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "?");
}

export async function createDoc(title: string): Promise<jsPDF> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  doc.setProperties({ title: pdfText(title), creator: `LifeWealth (${SITE})`, author: "LifeWealth by NAXLabs" });
  doc.setFont("helvetica", "normal");
  doc.setLineHeightFactor(1.25);
  return doc;
}

/** App icon, "LifeWealth", the report title and a subtitle. Returns the y where content can start. */
export function drawHeader(doc: jsPDF, assets: Assets, title: string, subtitle: string, titleAccent?: string): number {
  const { margin } = PAGE;
  let x = margin;
  if (assets.icon) {
    doc.addImage(assets.icon, "PNG", margin, margin - 2, 11, 11);
    x += 14;
  }
  doc.setTextColor(INK).setFont("helvetica", "bold").setFontSize(10).text("LifeWealth", x, margin + 2);
  doc.setFont("helvetica", "normal").setTextColor(MUTED).setFontSize(8).text(SITE, x, margin + 6.5);

  doc.setTextColor(INK).setFont("helvetica", "bold").setFontSize(20).text(pdfText(title), margin, margin + 22);
  if (titleAccent) {
    const x0 = margin + doc.getTextWidth(pdfText(title));
    doc.setTextColor(DANGER).text(pdfText(titleAccent), x0, margin + 22);
  }
  doc.setFont("helvetica", "normal").setTextColor(MUTED).setFontSize(10.5).text(pdfText(subtitle), margin, margin + 29);
  doc.setDrawColor(LINE).setLineWidth(0.3).line(margin, margin + 34, PAGE.w - margin, margin + 34);
  return margin + 42;
}

/** Footer on every page: source, creation date, page numbers and the NAXLabs logo. */
export function drawFooters(doc: jsPDF, assets: Assets, createdLabel: string): void {
  const pages = doc.getNumberOfPages();
  const { margin, w, h } = PAGE;
  for (let i = 1; i <= pages; i += 1) {
    doc.setPage(i);
    const y = h - 10;
    doc.setDrawColor(LINE).setLineWidth(0.2).line(margin, y - 5, w - margin, y - 5);
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(MUTED);
    doc.text(pdfText(`Created with LifeWealth - ${SITE} - ${createdLabel}`), margin, y);
    doc.link(margin, y - 3, doc.getTextWidth("Created with LifeWealth - ") + doc.getTextWidth(SITE), 4, { url: `https://${SITE}` });
    doc.text(`Page ${i} of ${pages}`, w / 2 + 18, y, { align: "center" });
    // NAXLabs logo with its website underneath, both linking to naxlabs.org
    const logoH = 4;
    const logoW = (291 / 48) * logoH;
    const logoX = w - margin - logoW;
    if (assets.naxlabs) {
      doc.text("by", logoX - 1.5, y - 0.6, { align: "right" });
      doc.addImage(assets.naxlabs, "PNG", logoX, y - 3.8, logoW, logoH);
    } else {
      doc.text("by NAXLabs", w - margin, y - 0.6, { align: "right" });
    }
    doc.setFontSize(7).setTextColor(ACCENT_LINK).text("naxlabs.org", w - margin, y + 3, { align: "right" });
    doc.link(logoX - 5, y - 4, logoW + 5, 8, { url: "https://naxlabs.org" });
  }
}

/** Start a new page if `needed` mm do not fit; returns the y to continue at. */
export function ensureSpace(doc: jsPDF, y: number, needed: number): number {
  if (y + needed <= PAGE.h - 22) return y;
  doc.addPage();
  return PAGE.margin + 4;
}

export function sectionTitle(doc: jsPDF, text: string, y: number): number {
  doc.setFont("helvetica", "bold").setFontSize(12).setTextColor(INK).text(pdfText(text), PAGE.margin, y);
  return y + 6;
}
