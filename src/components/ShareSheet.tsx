"use client";

/* eslint-disable @next/next/no-img-element -- preview of a locally generated image (blob URL) */
import { useEffect, useState } from "react";
import { site } from "@/config/site";
import { scoresOf } from "@/db/entries";
import type { EntryDoc, Settings } from "@/db/schema";
import { formatDay, type DateKey } from "@/domain/dates";
import { DIMENSIONS } from "@/domain/dimensions";
import { dayScore, dayStatus } from "@/domain/scoring";
import { statusMessage } from "@/domain/status";
import { downloadBlob } from "@/lib/device";
import type { ShareFormat, ShareTheme } from "@/lib/shareImage";
import { BottomSheet } from "./BottomSheet";

interface ShareSheetProps {
  open: boolean;
  onClose: () => void;
  date: DateKey;
  isToday: boolean;
  entry: EntryDoc | null | undefined;
  settings: Settings;
}

/**
 * Share the day as an image, a PDF or text. The image is drawn on the device;
 * on phones it goes to the native share sheet (Instagram, WhatsApp, X, ...).
 * Notes are never included.
 */
export function ShareSheet({ open, onClose, ...rest }: ShareSheetProps) {
  return (
    <BottomSheet open={open} onClose={onClose} title={rest.isToday ? "Share your day" : `Share ${formatDay(rest.date, "EEEE d MMM")}`}>
      {open && <ShareBody {...rest} />}
    </BottomSheet>
  );
}

function ShareBody({ date, isToday, entry, settings }: Omit<ShareSheetProps, "open" | "onClose">) {
  const [format, setFormat] = useState<ShareFormat>("square");
  const [theme, setTheme] = useState<ShareTheme>("dark");
  const [withName, setWithName] = useState(Boolean(settings.displayName));
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const scores = scoresOf(entry ?? undefined);
  const status = dayStatus(scores, settings.threshold, settings.counted);
  const name = withName && settings.displayName ? settings.displayName : "";
  const title = `Wealth (${name ? `${name} · ` : ""}${isToday ? "Today" : formatDay(date, "EEE")})`;
  const dateLabel = formatDay(date, "EEEE d MMMM yyyy");
  const statusText = statusMessage(status, settings.threshold);
  const score = dayScore(scores);
  const filename = `lifewealth-${date}-${format}.png`;

  const summary = [
    `My ${site.name} ${isToday ? "today" : `on ${formatDay(date, "EEE d MMM")}`}:`,
    DIMENSIONS.map((d) => `${d.id === "spiritual" ? "Spiritual" : d.label} ${scores[d.id] ?? "-"}`).join(" · "),
    status.fulfilled ? "Fulfilled: every area reached the Avg line." : `${status.met} of ${status.total} at the Avg line${score !== undefined ? `, day score ${score}` : ""}.`,
  ].join("\n");
  const shareText = `${summary}\nBalance your five kinds of wealth:`;

  // Re-draw the preview whenever an option changes.
  useEffect(() => {
    let cancelled = false;
    let url: string | null = null;
    import("@/lib/shareImage")
      .then(({ renderShareImage }) =>
        renderShareImage({ format, theme, title, dateLabel, scores, threshold: settings.threshold, statusText, fulfilled: status.fulfilled }),
      )
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setImage({ blob, url });
      })
      .catch(() => !cancelled && setNotice("The image could not be created."));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
    // scores is derived from entry; the serialised key keeps the effect stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [format, theme, title, dateLabel, statusText, settings.threshold, status.fulfilled, JSON.stringify(scores)]);

  const file = image ? new File([image.blob], filename, { type: "image/png" }) : null;
  const canShareFile = typeof navigator !== "undefined" && file !== null && Boolean(navigator.canShare?.({ files: [file] }));

  const shareImage = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], title: `My ${site.name}`, text: `${shareText} ${site.url}` });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setNotice("Sharing failed. You can download the image instead.");
    }
  };

  const sharePdf = async () => {
    setBusy(true);
    try {
      const [{ buildWealthReport }, { loadAssets }, { savePdf }] = await Promise.all([
        import("@/lib/pdf/wealthReport"),
        import("@/lib/pdf/common"),
        import("@/lib/pdf/save"),
      ]);
      const doc = await buildWealthReport({
        kind: "day",
        from: date,
        to: date,
        label: dateLabel,
        entries: entry ? [{ ...entry, notes: {}, dayNote: undefined }] : [], // notes stay private
        previous: [],
        displayName: name,
        threshold: settings.threshold,
        counted: settings.counted,
        today: date,
        assets: await loadAssets(),
      });
      await savePdf(doc, `lifewealth-day-${date}.pdf`);
    } catch {
      setNotice("The PDF could not be created.");
    } finally {
      setBusy(false);
    }
  };

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(`${shareText} ${site.url}`);
      setNotice("Copied. Paste it into any app.");
    } catch {
      setNotice("Copying is not allowed in this browser.");
    }
  };

  const text = encodeURIComponent(shareText);
  const url = encodeURIComponent(site.url);
  const intents = [
    { label: "X", href: `https://x.com/intent/post?text=${text}&url=${url}` },
    { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${url}` },
    { label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${url}` },
    { label: "WhatsApp", href: `https://wa.me/?text=${text}%20${url}` },
    { label: "Telegram", href: `https://t.me/share/url?url=${url}&text=${text}` },
    { label: "Threads", href: `https://www.threads.net/intent/post?text=${text}%20${url}` },
  ];

  return (
    <div className="flex flex-col gap-4 pb-2">
      <div className="mx-auto w-full max-w-xs overflow-hidden rounded-xl border border-line bg-surface">
        {image ? (
          <img
            src={image.url}
            alt={`Preview: ${title}, ${statusText}`}
            className="block h-auto w-full"
            width={1080}
            height={format === "story" ? 1920 : 1080}
          />
        ) : (
          <div className={`w-full animate-pulse ${format === "story" ? "aspect-[9/16]" : "aspect-square"}`} />
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Segmented
          label="Format"
          value={format}
          onChange={setFormat}
          options={[
            { id: "square", label: "Post" },
            { id: "story", label: "Story" },
          ]}
        />
        <Segmented
          label="Theme"
          value={theme}
          onChange={setTheme}
          options={[
            { id: "dark", label: "Dark" },
            { id: "light", label: "Light" },
          ]}
        />
      </div>
      {settings.displayName && (
        <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
          Show my name
          <input type="checkbox" checked={withName} onChange={(e) => setWithName(e.target.checked)} className="size-5 accent-[var(--accent)]" />
        </label>
      )}

      {canShareFile && (
        <button
          type="button"
          onClick={() => void shareImage()}
          className="h-12 w-full rounded-xl bg-accent text-base font-semibold text-accent-fg"
        >
          Share image
        </button>
      )}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          disabled={!image}
          onClick={() => image && downloadBlob(filename, image.blob)}
          className={`h-12 rounded-xl text-sm font-semibold disabled:opacity-50 ${
            canShareFile ? "border border-line bg-surface" : "bg-accent text-accent-fg"
          }`}
        >
          Download image
        </button>
        <button
          type="button"
          onClick={() => void sharePdf()}
          disabled={busy}
          className="h-12 rounded-xl border border-line bg-surface text-sm font-semibold disabled:opacity-50"
        >
          {busy ? "Creating…" : "PDF"}
        </button>
        <button type="button" onClick={() => void copyText()} className="h-12 rounded-xl border border-line bg-surface text-sm font-semibold">
          Copy text
        </button>
      </div>

      <div>
        <p className="mb-2 text-sm text-muted">Post the text and a link to:</p>
        <ul className="flex flex-wrap gap-2">
          {intents.map((i) => (
            <li key={i.label}>
              <a
                href={i.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10 items-center rounded-full border border-line px-4 text-sm font-medium hover:bg-surface"
              >
                {i.label}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted">To post the image on Instagram or in a story, use Share image (or download it first).</p>
      </div>

      {notice && (
        <p role="status" className="rounded-xl bg-surface p-3 text-sm">
          {notice}
        </p>
      )}
      <p className="text-xs text-muted">Shares include your scores and status only. Your notes and links are never included.</p>
    </div>
  );
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-1 rounded-xl bg-surface p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={`h-10 rounded-lg text-sm font-medium ${value === o.id ? "bg-bg text-fg shadow-sm" : "text-muted"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
