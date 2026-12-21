import { describe, expect, it } from "vitest";
import { EMBED_ORIGINS, linksInText, normalizeLink, parseEmbed, splitLinks } from "./embeds";

describe("normalizeLink", () => {
  it("accepts web links and upgrades them to https", () => {
    expect(normalizeLink("http://example.com/a#frag")).toBe("https://example.com/a");
    expect(normalizeLink("  instagram.com/p/ABC123/ ")).toBe("https://instagram.com/p/ABC123/");
  });

  it("rejects anything that is not a web link", () => {
    expect(normalizeLink("javascript:alert(1)")).toBeNull();
    expect(normalizeLink("data:text/html,hi")).toBeNull();
    expect(normalizeLink("ftp://example.com")).toBeNull();
    expect(normalizeLink("not a link")).toBeNull();
    expect(normalizeLink("https://user:pw@example.com")).toBeNull();
    expect(normalizeLink(`https://example.com/${"a".repeat(600)}`)).toBeNull();
  });
});

describe("parseEmbed", () => {
  it.each([
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10", "youtube", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"],
    ["https://youtu.be/dQw4w9WgXcQ", "youtube", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"],
    ["https://youtube.com/shorts/abc_DEF-123", "youtube", "https://www.youtube-nocookie.com/embed/abc_DEF-123"],
    ["https://vimeo.com/76979871", "vimeo", "https://player.vimeo.com/video/76979871?dnt=1"],
    ["https://www.instagram.com/p/C1a2B3c4D5e/", "instagram", "https://www.instagram.com/p/C1a2B3c4D5e/embed/"],
    ["https://www.instagram.com/reel/C1a2B3c4D5e/?igsh=x", "instagram", "https://www.instagram.com/reel/C1a2B3c4D5e/embed/"],
    ["https://x.com/naxlabs/status/1870000000000000000", "x", "https://platform.twitter.com/embed/Tweet.html?id=1870000000000000000&dnt=true"],
    ["https://twitter.com/a/status/123456789", "x", "https://platform.twitter.com/embed/Tweet.html?id=123456789&dnt=true"],
    ["https://www.tiktok.com/@someone/video/7312345678901234567", "tiktok", "https://www.tiktok.com/embed/v2/7312345678901234567"],
    [
      "https://www.linkedin.com/posts/alex_life-activity-7276543210987654321-AbCd",
      "linkedin",
      "https://www.linkedin.com/embed/feed/update/urn:li:activity:7276543210987654321",
    ],
    ["https://www.threads.net/@alex.k/post/C9xYz_1AbC", "threads", "https://www.threads.net/@alex.k/post/C9xYz_1AbC/embed"],
    ["https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC", "spotify", "https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC"],
    ["https://open.spotify.com/intl-id/album/1ATL5GLyefJaxhQzSPVrLX", "spotify", "https://open.spotify.com/embed/album/1ATL5GLyefJaxhQzSPVrLX"],
    ["https://www.pinterest.com/pin/123456789012345678/", "pinterest", "https://assets.pinterest.com/ext/embed.html?id=123456789012345678"],
  ])("embeds %s", (link, platform, src) => {
    const embed = parseEmbed(link);
    expect(embed.platform).toBe(platform);
    expect(embed.src).toBe(src);
  });

  it("embeds Facebook posts through the official plugin with the link encoded", () => {
    const embed = parseEmbed("https://www.facebook.com/naxlabs/posts/pfbid0abc");
    expect(embed.platform).toBe("facebook");
    expect(embed.src).toBe(
      "https://www.facebook.com/plugins/post.php?href=https%3A%2F%2Fwww.facebook.com%2Fnaxlabs%2Fposts%2Fpfbid0abc&show_text=true&width=500",
    );
  });

  it("shows profiles and unknown sites as plain link cards", () => {
    expect(parseEmbed("https://www.instagram.com/naxlabs/").src).toBeUndefined();
    expect(parseEmbed("https://x.com/naxlabs").src).toBeUndefined();
    const other = parseEmbed("https://naxlabs.org/blog");
    expect(other.platform).toBe("link");
    expect(other.host).toBe("naxlabs.org");
    expect(other.src).toBeUndefined();
  });

  it("never builds an embed from an unsafe ID", () => {
    expect(parseEmbed("https://www.youtube.com/watch?v=%22%3E%3Cscript%3E").src).toBeUndefined();
    expect(parseEmbed("https://www.instagram.com/p/abc%2F..%2Fevil/").src).toBeUndefined();
  });

  it("only loads embeds from allowed origins", () => {
    const links = [
      "https://youtu.be/dQw4w9WgXcQ",
      "https://vimeo.com/1",
      "https://instagram.com/p/A1/",
      "https://x.com/a/status/1",
      "https://tiktok.com/@a/video/1",
      "https://facebook.com/a/videos/1",
      "https://linkedin.com/feed/update/urn:li:activity:1234567890123",
      "https://threads.net/@a/post/B1",
      "https://open.spotify.com/show/A1",
      "https://soundcloud.com/artist/track",
      "https://pinterest.com/pin/1/",
    ];
    for (const link of links) {
      const src = parseEmbed(link).src;
      expect(src, link).toBeDefined();
      expect(EMBED_ORIGINS.some((origin) => src!.startsWith(`${origin}/`)), link).toBe(true);
    }
  });
});

describe("links in note text", () => {
  it("finds links and leaves trailing punctuation out", () => {
    expect(linksInText("Look: https://youtu.be/abc, and http://example.com/x.")).toEqual([
      "https://youtu.be/abc",
      "https://example.com/x",
    ]);
  });

  it("splits text into plain parts and links", () => {
    expect(splitLinks("See https://naxlabs.org now")).toEqual([
      { text: "See " },
      { text: "https://naxlabs.org", href: "https://naxlabs.org/" },
      { text: " now" },
    ]);
  });
});

describe("security policy", () => {
  it("allows exactly the embed origins in frame-src", async () => {
    const { readFileSync } = await import("node:fs");
    const headers = readFileSync("public/_headers", "utf8");
    const frameSrc = headers.match(/frame-src ([^;]+);/)?.[1]?.trim().split(/\s+/) ?? [];
    expect([...frameSrc].sort()).toEqual([...EMBED_ORIGINS].sort());
  });
});
