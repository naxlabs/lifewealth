"use client";

import { useEffect, useRef, useState } from "react";
import type { Serwist } from "@serwist/window";

/**
 * Registers the service worker (production builds only) and shows a small
 * "New version available" toast instead of swapping code under the user.
 */
export function UpdatePrompt() {
  const [waiting, setWaiting] = useState(false);
  const swRef = useRef<Serwist | null>(null);
  const reloadRequested = useRef(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let cancelled = false;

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
    });

    return () => {
      cancelled = true;
    };
  }, []);

  if (!waiting) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-line bg-surface p-3 pl-4 shadow-lg lg:bottom-6"
    >
      <p className="flex-1 text-sm">A new version is available.</p>
      <button
        type="button"
        onClick={() => {
          reloadRequested.current = true;
          swRef.current?.messageSkipWaiting();
        }}
        className="h-11 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-fg"
      >
        Reload
      </button>
    </div>
  );
}
