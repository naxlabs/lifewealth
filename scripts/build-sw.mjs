// Builds the service worker after `next build` has written the static export to out/.
// 1. Bundle src/sw.ts with esbuild.
// 2. Inject a precache manifest of every file in out/ (HTML, RSC payloads, JS, CSS, icons),
//    so the whole app works offline after the first visit, including client-side navigation.
import { mkdir } from "node:fs/promises";
import { build } from "esbuild";
import { injectManifest } from "@serwist/build";

const tmp = ".serwist/sw.js";
await mkdir(".serwist", { recursive: true });

await build({
  entryPoints: ["src/sw.ts"],
  bundle: true,
  format: "iife",
  target: "es2020",
  minify: true,
  outfile: tmp,
  define: { "process.env.NODE_ENV": '"production"' },
  logLevel: "warning",
});

const { count, size, warnings } = await injectManifest({
  swSrc: tmp,
  swDest: "out/sw.js",
  globDirectory: "out",
  globPatterns: ["**/*.{html,txt,js,css,svg,png,ico,webmanifest,json}"],
  // Install-dialog screenshots and the social preview image are never needed offline.
  globIgnores: ["sw.js", "_headers", "**/*.map", "screenshots/**", "og.png"],
  // Hashed Next.js assets never change, so their URL is their revision.
  dontCacheBustURLsMatching: /^_next\/static\//,
  maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
});

for (const warning of warnings) console.warn(`[sw] ${warning}`);
console.log(`[sw] precaching ${count} files (${(size / 1024).toFixed(0)} KiB) -> out/sw.js`);
