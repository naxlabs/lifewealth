/**
 * Turns a link to a social media post into a safe embed description.
 * Embeds are only ever built from IDs parsed out of known URL shapes, never by
 * framing an arbitrary page. Unknown links are shown as plain link cards.
 */

export type Platform =
  | "youtube"
  | "vimeo"
  | "instagram"
  | "x"
  | "tiktok"
  | "facebook"
  | "linkedin"
  | "threads"
  | "spotify"
  | "soundcloud"
  | "pinterest"
  | "link";

export interface Embed {
  platform: Platform;
  /** Human name of the platform, e.g. "YouTube". */
  name: string;
  /** The link the user added, normalised to https. */
  url: string;
  /** Host shown on the card, e.g. "youtube.com". */
  host: string;
  /** iframe src, when the platform can be embedded. */
  src?: string;
  /** Either a fixed height in px or an aspect ratio (width / height). */
  height?: number;
  aspect?: number;
}

export const MAX_LINKS_PER_DAY = 10;
export const MAX_LINK_LENGTH = 500;

/** Hosts that embeds may load from; mirrored in the Content-Security-Policy frame-src. */
export const EMBED_ORIGINS = [
  "https://www.youtube-nocookie.com",
  "https://player.vimeo.com",
  "https://www.instagram.com",
  "https://platform.twitter.com",
  "https://www.tiktok.com",
  "https://www.facebook.com",
  "https://www.linkedin.com",
  "https://www.threads.net",
  "https://open.spotify.com",
  "https://w.soundcloud.com",
  "https://assets.pinterest.com",
] as const;

const NAMES: Record<Platform, string> = {
  youtube: "YouTube",
  vimeo: "Vimeo",
  instagram: "Instagram",
  x: "X",
  tiktok: "TikTok",
  facebook: "Facebook",
  linkedin: "LinkedIn",
  threads: "Threads",
  spotify: "Spotify",
  soundcloud: "SoundCloud",
  pinterest: "Pinterest",
  link: "Link",
};

/** Validates and normalises a link typed or pasted by the user. Returns null if it is not a web link. */
export function normalizeLink(input: string): string | null {
  let text = input.trim();
  if (!text || text.length > MAX_LINK_LENGTH) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(text)) text = `https://${text}`;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (!url.hostname.includes(".") || url.username || url.password) return null;
  url.protocol = "https:";
  url.hash = "";
  return url.toString();
}

const ID = /^[A-Za-z0-9_-]+$/;

export function parseEmbed(link: string): Embed {
  const url = new URL(link);
  const host = url.hostname.replace(/^(www\.|m\.|mobile\.)/, "").toLowerCase();
  const parts = url.pathname.split("/").filter(Boolean);
  const base = { url: url.toString(), host };
  const make = (platform: Platform, extra: Partial<Embed> = {}): Embed => ({ platform, name: NAMES[platform], ...base, ...extra });

  // YouTube: watch?v=, youtu.be/, shorts/, live/, embed/
  if (host === "youtube.com" || host === "music.youtube.com" || host === "youtu.be") {
    let id: string | null = null;
    let vertical = false;
    if (host === "youtu.be") id = parts[0] ?? null;
    else if (parts[0] === "watch") id = url.searchParams.get("v");
    else if (parts[0] === "shorts" || parts[0] === "live" || parts[0] === "embed") {
      id = parts[1] ?? null;
      vertical = parts[0] === "shorts";
    }
    if (id && ID.test(id)) {
      return make("youtube", { src: `https://www.youtube-nocookie.com/embed/${id}`, aspect: vertical ? 9 / 16 : 16 / 9 });
    }
    return make("youtube");
  }

  if (host === "vimeo.com") {
    const id = parts.find((p) => /^\d+$/.test(p));
    return id ? make("vimeo", { src: `https://player.vimeo.com/video/${id}?dnt=1`, aspect: 16 / 9 }) : make("vimeo");
  }

  if (host === "instagram.com") {
    const kind = parts[0];
    const code = parts[1];
    if ((kind === "p" || kind === "reel" || kind === "tv") && code && ID.test(code)) {
      return make("instagram", { src: `https://www.instagram.com/${kind}/${code}/embed/`, height: 640 });
    }
    return make("instagram");
  }

  if (host === "x.com" || host === "twitter.com") {
    const i = parts.indexOf("status");
    const id = i >= 0 ? parts[i + 1] : undefined;
    if (id && /^\d+$/.test(id)) {
      return make("x", { src: `https://platform.twitter.com/embed/Tweet.html?id=${id}&dnt=true`, height: 560 });
    }
    return make("x");
  }

  if (host === "tiktok.com") {
    const i = parts.indexOf("video");
    const id = i >= 0 ? parts[i + 1] : undefined;
    if (id && /^\d+$/.test(id)) return make("tiktok", { src: `https://www.tiktok.com/embed/v2/${id}`, height: 740 });
    return make("tiktok");
  }

  if (host === "facebook.com" || host === "fb.watch") {
    const isVideo = host === "fb.watch" || parts.includes("videos") || parts[0] === "watch" || parts[0] === "reel";
    const isPost = parts.includes("posts") || parts[0] === "permalink.php" || parts[0] === "story.php" || parts.includes("photos");
    if (host === "facebook.com" && (isVideo || isPost)) {
      const plugin = isVideo ? "video" : "post";
      const href = encodeURIComponent(url.toString());
      return make("facebook", { src: `https://www.facebook.com/plugins/${plugin}.php?href=${href}&show_text=true&width=500`, height: isVideo ? 480 : 620 });
    }
    return make("facebook");
  }

  if (host === "linkedin.com") {
    const match = url.pathname.match(/(?:activity|share|ugcPost)[-:](\d{10,})/);
    if (match) {
      const kind = /share[-:]/.test(url.pathname) ? "share" : /ugcPost/.test(url.pathname) ? "ugcPost" : "activity";
      return make("linkedin", { src: `https://www.linkedin.com/embed/feed/update/urn:li:${kind}:${match[1]}`, height: 600 });
    }
    return make("linkedin");
  }

  if (host === "threads.net" || host === "threads.com") {
    const user = parts[0];
    if (user?.startsWith("@") && parts[1] === "post" && parts[2] && ID.test(parts[2]) && ID.test(user.slice(1).replace(/\./g, "_"))) {
      return make("threads", { src: `https://www.threads.net/${user}/post/${parts[2]}/embed`, height: 600 });
    }
    return make("threads");
  }

  if (host === "open.spotify.com") {
    const offset = parts[0]?.startsWith("intl-") ? 1 : 0;
    const kind = parts[offset];
    const id = parts[offset + 1];
    if (kind && ["track", "album", "playlist", "episode", "show", "artist"].includes(kind) && id && ID.test(id)) {
      const compact = kind === "track" || kind === "episode";
      return make("spotify", { src: `https://open.spotify.com/embed/${kind}/${id}`, height: compact ? 152 : 352 });
    }
    return make("spotify");
  }

  if (host === "soundcloud.com" && parts.length >= 2) {
    const clean = `https://soundcloud.com/${parts.slice(0, 3).join("/")}`;
    return make("soundcloud", {
      src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(clean)}&visual=false&show_comments=false`,
      height: 166,
    });
  }

  if (host === "pinterest.com" || /^[a-z]{2}\.pinterest\.com$/.test(host)) {
    const i = parts.indexOf("pin");
    const id = i >= 0 ? parts[i + 1] : undefined;
    if (id && /^\d+$/.test(id)) return make("pinterest", { src: `https://assets.pinterest.com/ext/embed.html?id=${id}`, height: 620 });
    return make("pinterest");
  }

  return make("link");
}

const URL_IN_TEXT = /\bhttps?:\/\/[^\s<>"'()]+[^\s<>"'().,!?;:]/gi;

/** Web links written inside a note, in order of appearance. */
export function linksInText(text: string): string[] {
  const found: string[] = [];
  for (const match of text.matchAll(URL_IN_TEXT)) {
    const link = normalizeLink(match[0]);
    if (link && !found.includes(link)) found.push(link);
  }
  return found;
}

/** Splits note text into plain text and links, so links can be made clickable. */
export function splitLinks(text: string): { text: string; href?: string }[] {
  const parts: { text: string; href?: string }[] = [];
  let last = 0;
  for (const match of text.matchAll(URL_IN_TEXT)) {
    const start = match.index ?? 0;
    if (start > last) parts.push({ text: text.slice(last, start) });
    const href = normalizeLink(match[0]);
    parts.push(href ? { text: match[0], href } : { text: match[0] });
    last = start + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
