"use client";

import { useId, useState, type FormEvent } from "react";
import { MAX_LINKS_PER_DAY, normalizeLink, parseEmbed } from "@/domain/embeds";
import { CloseIcon } from "./Icons";

interface LinksEditorProps {
  links: string[];
  onAdd: (link: string) => Promise<boolean>;
  onRemove: (link: string) => void;
}

/** Attach links (for example social media posts) to the day; they appear in the Life Diary. */
export function LinksEditor({ links, onAdd, onRemove }: LinksEditorProps) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();
  const hintId = useId();
  const full = links.length >= MAX_LINKS_PER_DAY;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const link = normalizeLink(value);
    if (!link) {
      setError("That does not look like a web link.");
      return;
    }
    if (links.includes(link)) {
      setError("This link is already added.");
      return;
    }
    const ok = await onAdd(link);
    if (ok) {
      setValue("");
      setError(null);
    } else {
      setError("The link could not be added.");
    }
  };

  return (
    <section aria-labelledby={`${inputId}-title`} className="mt-6 border-t border-line pt-4">
      <h3 id={`${inputId}-title`} className="font-semibold">
        Links
      </h3>
      <p id={hintId} className="text-sm text-muted">
        Add posts from Instagram, YouTube, X, TikTok, Facebook, LinkedIn, Threads, Spotify and more. They show in your
        Life Diary for this day.
      </p>

      {links.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2">
          {links.map((link) => {
            const embed = parseEmbed(link);
            return (
              <li key={link} className="flex items-center gap-2 rounded-xl bg-surface py-1 pr-1 pl-3">
                <span className="shrink-0 text-xs font-semibold text-muted">{embed.platform === "link" ? "Link" : embed.name}</span>
                <span className="min-w-0 flex-1 truncate text-sm">{link.replace(/^https:\/\/(www\.)?/, "")}</span>
                <button
                  type="button"
                  onClick={() => onRemove(link)}
                  className="grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-bg hover:text-fg"
                  aria-label={`Remove link ${link}`}
                >
                  <CloseIcon className="size-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {full ? (
        <p className="mt-3 text-sm text-muted">You have added the maximum of {MAX_LINKS_PER_DAY} links for this day.</p>
      ) : (
        <form onSubmit={(event) => void submit(event)} className="mt-3 flex gap-2" noValidate>
          <label htmlFor={inputId} className="sr-only">
            Add a link
          </label>
          <input
            id={inputId}
            type="url"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="done"
            placeholder="Paste a link"
            value={value}
            aria-describedby={hintId}
            aria-invalid={error ? true : undefined}
            onChange={(event) => {
              setValue(event.target.value);
              setError(null);
            }}
            className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-base"
          />
          <button
            type="submit"
            disabled={!value.trim()}
            className="h-12 shrink-0 rounded-xl border border-line px-4 text-sm font-semibold hover:bg-surface disabled:opacity-50"
          >
            Add
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-1 text-sm text-warning">
          {error}
        </p>
      )}
    </section>
  );
}
