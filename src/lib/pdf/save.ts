"use client";

import type { jsPDF } from "jspdf";

/**
 * Hands the PDF to the user. On phones (touch screens with the Web Share API)
 * it opens the share sheet, which includes "Save to Files"; elsewhere it
 * downloads the file.
 */
export async function savePdf(doc: jsPDF, filename: string): Promise<void> {
  const blob = doc.output("blob");
  const file = new File([blob], filename, { type: "application/pdf" });
  const touch = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return; // user closed the sheet
      // fall through to a normal download
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
