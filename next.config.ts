import type { NextConfig } from "next";

/**
 * Offline-first: the whole app is exported as static files (out/), so the
 * service worker can precache every route and Cloudflare Workers can serve it
 * as static assets. No server features (Server Actions, route handlers,
 * request-time rendering) are allowed; the build fails if one slips in.
 */
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true, // out/heatmap/index.html -> /heatmap/
  images: { unoptimized: true }, // the default image optimizer needs a server
  reactStrictMode: true,
  poweredByHeader: false,
};

export default nextConfig;
