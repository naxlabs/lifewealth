"use client";

import { useSyncExternalStore } from "react";

/**
 * PWA install state, shared app-wide.
 * - Chromium browsers fire `beforeinstallprompt`; we keep the event and show our
 *   own prompt at a good moment instead of the browser's mini-infobar.
 * - iOS/iPadOS has no install event; users add the app from the Share menu, so we
 *   show instructions there.
 * - Once installed (or opened from the home screen) nothing is shown.
 */

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type InstallPlatform = "ios" | "prompt" | "manual";

export interface InstallState {
  installed: boolean;
  /** How this browser can install: our prompt, iOS share-sheet steps, or the browser menu. */
  platform: InstallPlatform;
  ready: boolean;
}

const DISMISS_KEY = "lw-install-dismissed-at";
const DISMISS_DAYS = 14;

let deferred: BeforeInstallPromptEvent | null = null;
let installedNow = false;
let state: InstallState = { installed: false, platform: "manual", ready: false };
const listeners = new Set<() => void>();

function isIOS(): boolean {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac; touch support tells them apart.
  return /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: window-controls-overlay)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function compute(): InstallState {
  return {
    installed: installedNow || isStandalone(),
    platform: deferred ? "prompt" : isIOS() ? "ios" : "manual",
    ready: true,
  };
}

function update() {
  state = compute();
  listeners.forEach((l) => l());
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // keep the browser's own banner away; we ask at a better moment
    deferred = event as BeforeInstallPromptEvent;
    update();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    installedNow = true;
    update();
  });
  window.matchMedia("(display-mode: standalone)").addEventListener("change", update);
  queueMicrotask(update);
}

const serverState: InstallState = { installed: false, platform: "manual", ready: false };

export function useInstallState(): InstallState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => serverState,
  );
}

/** Shows the browser's install dialog (Chromium only). */
export async function promptInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
  if (!deferred) return "unavailable";
  const event = deferred;
  deferred = null; // the event can be used only once
  await event.prompt();
  const { outcome } = await event.userChoice;
  if (outcome === "dismissed") dismissInstall();
  update();
  return outcome;
}

export function dismissInstall(): void {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // ignore: storage may be unavailable
  }
  update();
}

export function recentlyDismissed(now: number = Date.now()): boolean {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY));
    return Number.isFinite(at) && at > 0 && now - at < DISMISS_DAYS * 86_400_000;
  } catch {
    return false;
  }
}
