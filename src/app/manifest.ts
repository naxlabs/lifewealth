import type { MetadataRoute } from "next";
import { site } from "@/config/site";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: site.name,
    short_name: site.name,
    description: "Score your five kinds of wealth every day and see whether you lived a balanced, fulfilled day.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0d1117",
    theme_color: "#0d1117",
    categories: ["health", "lifestyle", "productivity"],
    lang: "en",
    dir: "ltr",
    prefer_related_applications: false,
    shortcuts: [
      { name: "Score today", short_name: "Today", url: "/", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Life in weeks", short_name: "Life", url: "/life/", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Heatmap", short_name: "Heatmap", url: "/heatmap/", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Life Diary", short_name: "Diary", url: "/diary/", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
    // Shown in the richer install dialog on Android and desktop Chrome/Edge.
    screenshots: [
      { src: "/screenshots/home-narrow.png", sizes: "780x1688", type: "image/png", form_factor: "narrow", label: "Wealth today: five bars against the Avg line" },
      { src: "/screenshots/life-narrow.png", sizes: "780x1688", type: "image/png", form_factor: "narrow", label: "Your life in weeks" },
      { src: "/screenshots/home-wide.png", sizes: "1280x800", type: "image/png", form_factor: "wide", label: `${site.name} on desktop` },
    ],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
