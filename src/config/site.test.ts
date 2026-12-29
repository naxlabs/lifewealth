import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hostOf, site, siteTitle } from "./site";

describe("site config", () => {
  it("uses https addresses without a trailing slash", () => {
    for (const url of [site.url, site.sourceUrl, ...(site.maker ? [site.maker.url] : [])]) {
      expect(url).toMatch(/^https:\/\/.+[^/]$/);
    }
  });

  it("names the license that package.json declares", () => {
    expect(site.license).toBe(JSON.parse(readFileSync("package.json", "utf8")).license);
  });

  it("points to logo files that exist", () => {
    for (const file of site.maker ? [site.maker.logo.light, site.maker.logo.dark] : []) {
      expect(readFileSync(`public${file}`).length).toBeGreaterThan(0);
    }
  });

  it("builds the title and host shown to people", () => {
    expect(siteTitle).toContain(site.name);
    expect(hostOf("https://example.org/path")).toBe("example.org");
  });
});

describe("a copy without a maker", () => {
  afterEach(() => {
    vi.doUnmock("@/config/site");
    vi.resetModules();
  });

  it("creates PDFs with its own name and no maker", async () => {
    vi.resetModules();
    vi.doMock("@/config/site", async (original) => {
      const actual = await original<typeof import("./site")>();
      return { ...actual, site: { ...actual.site, name: "My Copy", url: "https://example.org", maker: null }, siteTitle: "My Copy" };
    });
    const { createDoc, drawFooters, drawHeader } = await import("@/lib/pdf/common");
    const doc = await createDoc("Test");
    drawHeader(doc, {}, "Report", "Today");
    drawFooters(doc, {}, "Created today");
    const pdf = doc.output();
    expect(pdf).toContain("My Copy");
    expect(pdf).toContain("https://example.org");
    expect(pdf).not.toMatch(/NAXLabs|LifeWealth/i);
  });
});
