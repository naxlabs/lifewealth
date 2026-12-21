"use client";

import { useState, useSyncExternalStore } from "react";
import { parseEmbed, splitLinks } from "@/domain/embeds";

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

export function useOnline(): boolean {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
}

const LINK_REL = "noopener noreferrer nofollow ugc";

function shortUrl(url: string): string {
  const u = new URL(url);
  const path = u.pathname.length > 32 ? `${u.pathname.slice(0, 31)}…` : u.pathname;
  return `${u.hostname.replace(/^www\./, "")}${path === "/" ? "" : path}`;
}

/**
 * A link attached to a diary day. Social posts are embedded only after the user
 * taps "Show post" (or turned on auto-loading in Settings): loading an embed
 * contacts the platform, which then sees the visitor's IP address and may set cookies.
 */
export function SocialEmbed({ link, autoLoad }: { link: string; autoLoad: boolean }) {
  const embed = parseEmbed(link);
  const online = useOnline();
  const [requested, setRequested] = useState(false);
  const show = Boolean(embed.src) && online && (requested || autoLoad);
  const label = embed.platform === "link" ? `Link to ${embed.host}` : `${embed.name} post`;

  return (
    <div role="group" aria-label={label} className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="flex items-center gap-3 p-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-bg text-xs font-bold text-muted" aria-hidden>
          {embed.platform === "link" ? "Web" : embed.name.slice(0, 2)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{embed.platform === "link" ? embed.host : `${embed.name} post`}</p>
          <p className="truncate text-xs text-muted">{shortUrl(embed.url)}</p>
        </div>
        <a
          href={embed.url}
          target="_blank"
          rel={LINK_REL}
          className="flex h-10 shrink-0 items-center rounded-lg px-3 text-sm font-medium text-accent hover:bg-bg"
          aria-label={`Open ${embed.platform === "link" ? embed.host : `${embed.name} post`} in a new tab`}
        >
          Open
        </a>
      </div>

      {embed.src && !show && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2">
          <p className="text-xs text-muted">
            {online ? `Loads from ${embed.name} only when you tap. ${embed.name} will see your IP address.` : "You are offline. The post can load when you are back online."}
          </p>
          {online && (
            <button
              type="button"
              onClick={() => setRequested(true)}
              className="h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-fg"
            >
              Show post
            </button>
          )}
        </div>
      )}

      {show && embed.src && (
        <div className="border-t border-line bg-bg">
          <iframe
            src={embed.src}
            title={`${embed.name} post`}
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
            allow="encrypted-media; picture-in-picture; fullscreen; clipboard-write"
            allowFullScreen
            className="mx-auto block w-full max-w-[550px] border-0"
            style={embed.aspect ? { aspectRatio: String(embed.aspect), maxHeight: "80dvh" } : { height: embed.height }}
          />
        </div>
      )}
    </div>
  );
}

/** Note text with web links made clickable; other parts go through `render` (e.g. search highlighting). */
export function LinkedText({ text, render }: { text: string; render: (part: string) => React.ReactNode }) {
  return (
    <>
      {splitLinks(text).map((part, i) =>
        part.href ? (
          <a key={i} href={part.href} target="_blank" rel={LINK_REL} className="break-all text-accent underline underline-offset-2">
            {part.text}
          </a>
        ) : (
          <span key={i}>{render(part.text)}</span>
        ),
      )}
    </>
  );
}
