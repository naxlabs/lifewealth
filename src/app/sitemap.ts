import type { MetadataRoute } from "next";

export const dynamic = "force-static";

const SITE_URL = "https://lifewealth.naxlabs.org";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/heatmap/", "/life/", "/diary/", "/insights/", "/settings/", "/privacy/"].map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: "monthly",
    priority: path === "/" ? 1 : 0.6,
  }));
}
