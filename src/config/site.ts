/**
 * Everything that identifies this deployment: its name, address, maker and source code.
 *
 * Publishing your own copy? Change this file, the images in public/icons and public/brand, and
 * public/og.png. The LifeWealth and NAXLabs names and logos are not covered by the code license:
 * see TRADEMARKS.md. Set `maker` to null to show no logo at all.
 */
export interface Maker {
  name: string;
  /** Website, without a trailing slash. */
  url: string;
  logo: {
    /** For light backgrounds (also used in PDFs, so it must be a PNG). */
    light: string;
    /** For dark backgrounds. */
    dark: string;
    /** Size in pixels; only the proportion matters. */
    width: number;
    height: number;
  };
}

export interface Site {
  name: string;
  /** Public address, without a trailing slash. */
  url: string;
  /** Who serves the static files; named on the privacy page. */
  hostingProvider: string;
  sourceUrl: string;
  /** SPDX id of the code license. */
  license: string;
  maker: Maker | null;
}

export const site: Site = {
  name: "LifeWealth",
  url: "https://lifewealth.naxlabs.org",
  hostingProvider: "Cloudflare",
  sourceUrl: "https://github.com/naxlabs/lifewealth",
  license: "Apache-2.0",
  maker: {
    name: "NAXLabs",
    url: "https://naxlabs.org",
    logo: { light: "/brand/naxlabs.png", dark: "/brand/naxlabs-dark.png", width: 291, height: 48 },
  },
};

/** "example.org" from "https://example.org", for display. */
export const hostOf = (url: string): string => new URL(url).host;

/** "LifeWealth by NAXLabs", or only the name when there is no maker. */
export const siteTitle = site.maker ? `${site.name} by ${site.maker.name}` : site.name;

/** Version from package.json, set by next.config.ts. */
export const appVersion = process.env.NEXT_PUBLIC_APP_VERSION ?? "dev";
