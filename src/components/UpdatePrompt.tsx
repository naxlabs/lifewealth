"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Serwist } from "@serwist/window";
import { site } from "@/config/site";
import { Brand } from "./Brand";

const CHECK_EVERY_MS = 60 * 60 * 1000; // look for a new version every hour while open

/**
 * Registers the service worker (production builds only) and, when a new
 * version has downloaded, asks the user in a modal whether to update now.
 * - Never interrupts: the modal waits until no other sheet or dialog is open.
 * - "Later" keeps the current version; the modal comes back on the next visit.
 * - Updating only reloads after the user agrees, never on first install.
 */
export function UpdatePrompt() {
  const [waiting, setWaiting] = useState(false);
  const [open, setOpen] = useState(false);
  const [updating, setUpdating] = useState(false);
  const swRef = useRef<Serwist | null>(null);
  const reloadRequested = useRef(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let cancelled = false;
    let timer: number | undefined;
    const check = () => {
      if (document.visibilityState === "visible") void swRef.current?.update();
    };

    import("@serwist/window").then(({ Serwist }) => {
      if (cancelled) return;
      const sw = new Serwist("/sw.js", { scope: "/", type: "classic" });
      swRef.current = sw;
      sw.addEventListener("waiting", () => setWaiting(true));
      // Reload only after the user asked for the new version, never on first install.
      sw.addEventListener("controlling", () => {
        if (reloadRequested.current) window.location.reload();
      });
      void sw.register();
      timer = window.setInterval(check, CHECK_EVERY_MS);
      document.addEventListener("visibilitychange", check);
    });

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);

  // Show the modal once nothing else is open, so an update never interrupts scoring.
  useEffect(() => {
    if (!waiting || open) return;
    const tryOpen = () => {
      const busy = Array.from(document.querySelectorAll("dialog[open]")).some((d) => d !== dialogRef.current);
      if (!busy) setOpen(true);
    };
    tryOpen();
    const timer = window.setInterval(tryOpen, 1500);
    return () => window.clearInterval(timer);
  }, [waiting, open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const later = () => {
    setOpen(false);
    setWaiting(false); // ask again on the next visit
  };

  const update = () => {
    setUpdating(true);
    reloadRequested.current = true;
    swRef.current?.messageSkipWaiting();
    // Fallback if the new worker takes over without a controlling event.
    window.setTimeout(() => window.location.reload(), 4000);
  };

  return (
    <dialog
      ref={dialogRef}
      className="sheet"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={(event) => {
        event.preventDefault();
        if (!updating) later();
      }}
    >
      <div className="flex flex-col gap-4 px-5 pt-6 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <Brand />
        <div>
          <h2 id={titleId} className="text-lg font-semibold">
            Update available
          </h2>
          <p id={descId} className="mt-1 text-muted">
            A new version of {site.name} is ready. Update now to get the latest features and fixes. It only takes a moment,
            and your scores stay safely on this device.
          </p>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={later}
            disabled={updating}
            className="h-12 rounded-xl border border-line px-5 font-medium hover:bg-surface disabled:opacity-50"
          >
            Later
          </button>
          <button
            type="button"
            onClick={update}
            disabled={updating}
            autoFocus
            className="h-12 rounded-xl bg-accent px-6 font-semibold text-accent-fg disabled:opacity-70"
          >
            {updating ? "Updating…" : "Update now"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
