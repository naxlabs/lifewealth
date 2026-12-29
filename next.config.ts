import type { NextConfig } from "next";
import pkg from "./package.json";

/**
 * Offline-first: the whole app is exported as static files (out/), so the
 * service worker can precache every route and Cloudflare Workers can serve it
 * as static assets. No server features (Server Actions, route handlers,
 * request-time rendering) are allowed; the build fails if one slips in.
 */
const nextConfig: NextConfig = {
  output: "export",
  env: { NEXT_PUBLIC_APP_VERSION: pkg.version }, // shown in Settings
  trailingSlash: true, // out/heatmap/index.html -> /heatmap/
  images: { unoptimized: true }, // the default image optimizer needs a server
  reactStrictMode: true,
  poweredByHeader: false,
  turbopack: {
    resolveAlias: {
      // Unused optional jsPDF add-ons; see src/lib/stubs/empty.ts
      html2canvas: "./src/lib/stubs/empty.ts",
      canvg: "./src/lib/stubs/empty.ts",
      dompurify: "./src/lib/stubs/empty.ts",
    },
  },
};

export default nextConfig;
