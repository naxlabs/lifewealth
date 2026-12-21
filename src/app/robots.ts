import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: "https://lifewealth.naxlabs.org/sitemap.xml",
    host: "https://lifewealth.naxlabs.org",
  };
}
