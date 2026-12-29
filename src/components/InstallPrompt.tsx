"use client";

/* eslint-disable @next/next/no-img-element -- static export, small local icon */
import { useState } from "react";
import { site } from "@/config/site";
import { dismissInstall, promptInstall, recentlyDismissed, useInstallState } from "@/lib/install";
import { BottomSheet } from "./BottomSheet";

/** Steps for browsers without an install prompt (iOS share sheet, or the browser menu). */
export function InstallHelpSheet({ open, onClose, platform }: { open: boolean; onClose: () => void; platform: "ios" | "manual" }) {
  return (
    <BottomSheet open={open} onClose={onClose} title={`Install ${site.name}`}>
      {platform === "ios" ? (
        <ol className="flex list-decimal flex-col gap-3 pb-2 pl-5">
          <li>
            Tap the <strong>Share</strong> button <ShareGlyph /> in the browser toolbar.
          </li>
          <li>
            Scroll down and tap <strong>Add to Home Screen</strong>.
          </li>
          <li>
            Tap <strong>Add</strong>. {site.name} opens full screen from your home screen and works offline.
          </li>
        </ol>
      ) : (
        <div className="flex flex-col gap-3 pb-2">
          <p>
            In Chrome or Edge, open the browser menu and choose <strong>Install {site.name}</strong> (or the install icon in
            the address bar).
          </p>
          <p className="text-sm text-muted">
            On Android, use <strong>Add to Home screen</strong> from the menu. Some browsers, such as Firefox on desktop, do
            not support installing web apps; the app still works in the browser.
          </p>
        </div>
      )}
    </BottomSheet>
  );
}

function ShareGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" className="inline align-text-bottom" aria-label="Share icon" role="img">
      <path d="M12 3v12M8 7l4-4 4 4M6 11v9h12v-9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Small, dismissible card on Home, shown only after the user has engaged
 * (3 logged days or a first fulfilled day), never on the first visit, and not
 * again for 14 days after "Not now".
 */
export function InstallBanner({ engaged }: { engaged: boolean }) {
  const install = useInstallState();
  const [help, setHelp] = useState(false);
  const [hidden, setHidden] = useState(false);

  const eligible =
    install.ready && !install.installed && install.platform !== "manual" && engaged && !hidden && !recentlyDismissed();

  return (
    <>
      {eligible && (
        <aside aria-label="Install the app" className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3">
          <img src="/icons/icon-192.png" alt="" width={44} height={44} className="shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Install {site.name}</p>
            <p className="text-sm text-muted">Open it from your home screen, full screen and offline.</p>
          </div>
          <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
            <button
              type="button"
              onClick={() => (install.platform === "prompt" ? void promptInstall() : setHelp(true))}
              className="h-11 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-fg"
            >
              Install
            </button>
            <button
              type="button"
              onClick={() => {
                dismissInstall();
                setHidden(true);
              }}
              className="h-9 rounded-xl px-3 text-sm text-muted hover:text-fg"
            >
              Not now
            </button>
          </div>
        </aside>
      )}
      <InstallHelpSheet open={help} onClose={() => setHelp(false)} platform="ios" />
    </>
  );
}

/** Settings row: always available, so the user can install whenever they like. */
export function InstallSettingsRow() {
  const install = useInstallState();
  const [help, setHelp] = useState<"ios" | "manual" | null>(null);

  if (!install.ready) return null;
  if (install.installed) {
    return <p className="text-sm">{site.name} is installed on this device. ✓</p>;
  }

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">Install for one-tap access from your home screen, full screen and offline.</p>
        <button
          type="button"
          onClick={() => (install.platform === "prompt" ? void promptInstall() : setHelp(install.platform))}
          className="h-11 shrink-0 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-fg"
        >
          Install app
        </button>
      </div>
      {help && <InstallHelpSheet open onClose={() => setHelp(null)} platform={help} />}
    </>
  );
}
