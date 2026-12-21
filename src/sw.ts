/// <reference lib="webworker" />
import { Serwist, type PrecacheEntry, type SerwistGlobalConfig } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    // Replaced at build time (scripts/build-sw.mjs) with every file in out/.
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  precacheOptions: {
    cleanupOutdatedCaches: true,
    concurrency: 10,
    // Next.js adds ?_rsc=... to client navigations; the cached payload is the same file.
    ignoreURLParametersMatching: [/^_rsc$/, /^utm_/, /^d$/],
    directoryIndex: "index.html",
    cleanURLs: true,
  },
  // Wait for the user to press "Reload" in the update toast.
  skipWaiting: false,
  clientsClaim: true,
  navigationPreload: false,
  fallbacks: {
    entries: [{ url: "/404.html", matcher: ({ request }) => request.destination === "document" }],
  },
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") void self.skipWaiting();
});

serwist.addEventListeners();
